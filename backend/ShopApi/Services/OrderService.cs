using Microsoft.EntityFrameworkCore;
using Npgsql;
using ShopApi.Data;
using ShopApi.DTOs;
using ShopApi.Entities;
using ShopApi.Interfaces;

namespace ShopApi.Services;

public class OrderService(AppDbContext db, IEnumerable<IPaymentProcessor> processors, Mailer mailer)
{
    private IQueryable<Order> Full => db.Orders.Include(o => o.Items).Include(o => o.Payments);

    public async Task<OrderDto> PlaceAsync(PlaceOrderRequest r, int? customerId, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(r.CustomerName)) throw new DomainException("Name is required.");
        if (!Validation.BdPhone().IsMatch(r.Phone?.Trim() ?? "")) throw new DomainException("Enter a valid phone number (01XXXXXXXXX).");
        if (string.IsNullOrWhiteSpace(r.Address)) throw new DomainException("Address is required.");
        if (r.Items is not { Count: > 0 }) throw new DomainException("Your cart is empty.");

        var email = r.Email?.Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(email)) email = null;
        else if (!System.Net.Mail.MailAddress.TryCreate(email, out var parsed) || parsed.Address != email) throw new DomainException("Enter a valid email address.");

        var s = await db.StoreSettings.AsNoTracking().FirstAsync(ct);
        var proc = processors.FirstOrDefault(p => p.Method == r.PaymentMethod?.ToLowerInvariant())
                   ?? throw new DomainException("Unsupported payment method.");

        var wanted = r.Items.GroupBy(i => i.VariantId).ToDictionary(g => g.Key, g => g.Sum(i => i.Quantity));
        var variants = await db.Variants.Where(v => wanted.Keys.Contains(v.Id)).ToListAsync(ct);
        var products = await db.Products.Where(p => variants.Select(v => v.ProductId).Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);

        var order = new Order
        {
            OrderNumber = Guid.NewGuid().ToString("N"), // temporary, replaced after we know the Id
            CustomerId = customerId, CustomerEmail = email, CustomerName = r.CustomerName.Trim(), Phone = r.Phone!.Trim(), Address = r.Address.Trim(),
            Note = r.Note?.Trim(), DeliveryArea = r.DeliveryArea, PaymentMethod = proc.Method,
        };

        foreach (var (variantId, qty) in wanted)
        {
            var v = variants.FirstOrDefault(x => x.Id == variantId);
            if (v is null || !products.TryGetValue(v.ProductId, out var p) || !p.IsActive) throw new DomainException("An item in your cart is no longer available.");
            if (qty is < 1 or > 1000) throw new DomainException("Invalid quantity.");
            if (!v.IsInStock || v.StockQuantity < qty) throw new DomainException($"{p.Name} ({v.Label}) is out of stock or has limited stock.");
            v.StockQuantity -= qty;
            order.Items.Add(new OrderItem { ProductId = p.Id, VariantId = v.Id, ProductName = p.Name, VariantLabel = v.Label, UnitPrice = v.EffectivePrice, Quantity = qty });
        }

        order.Subtotal = order.Items.Sum(i => i.UnitPrice * i.Quantity);
        order.DeliveryCharge = s.FreeDeliveryAbove > 0 && order.Subtotal >= s.FreeDeliveryAbove ? 0
            : r.DeliveryArea == DeliveryArea.InsideDhaka ? s.DeliveryInsideDhaka : s.DeliveryOutsideDhaka;
        order.TotalAmount = order.Subtotal + order.DeliveryCharge;

        var pay = await proc.CreateAsync(order, new PaymentRequest(r.SenderNumber, r.TransactionId), s, ct);
        order.Payments.Add(pay);

        await using var tx = await db.Database.BeginTransactionAsync(ct);
        try
        {
            db.Orders.Add(order);
            await db.SaveChangesAsync(ct);
            order.OrderNumber = $"ORD-{DateTime.UtcNow.Year}-{1000 + order.Id}";
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            throw new DomainException("This TrxID has already been submitted. Please check it and try again.");
        }
        mailer.OrderPlaced(order, s.StoreName);
        return OrderDto.From(order);
    }

    public async Task<OrderDto?> TrackAsync(string orderNumber, string phone, CancellationToken ct)
    {
        var no = orderNumber.Trim().ToUpperInvariant();
        var o = await Full.AsNoTracking().FirstOrDefaultAsync(x => x.OrderNumber == no && x.Phone == phone.Trim(), ct);
        return o is null ? null : OrderDto.From(o);
    }

    /// <summary>Customer fixes a rejected TrxID.</summary>
    public async Task<OrderDto> ResubmitAsync(ResubmitPaymentRequest r, CancellationToken ct)
    {
        var o = await Full.FirstOrDefaultAsync(x => x.OrderNumber == r.OrderNumber.Trim().ToUpperInvariant() && x.Phone == r.Phone.Trim(), ct)
                ?? throw new DomainException("Order not found.");
        if (o.PaymentMethod != "bkash" || o.PaymentStatus != PaymentStatus.Rejected || o.OrderStatus == OrderStatus.Cancelled)
            throw new DomainException("Payment cannot be re-submitted for this order.");
        var s = await db.StoreSettings.AsNoTracking().FirstAsync(ct);
        var proc = processors.First(p => p.Method == "bkash");
        o.Payments.Add(await proc.CreateAsync(o, new PaymentRequest(r.SenderNumber, r.TransactionId), s, ct));
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex)) { throw new DomainException("This TrxID has already been submitted."); }
        return OrderDto.From(o);
    }

    // ---------- admin operations ----------
    public async Task<OrderDto> ApprovePaymentAsync(int id, CancellationToken ct)
    {
        var o = await Full.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new DomainException("Order not found.");
        if (o.OrderStatus == OrderStatus.Cancelled) throw new DomainException("Order is cancelled.");
        var t = o.Payments.OrderByDescending(p => p.Id).FirstOrDefault(p => p.Status == PaymentStatus.VerificationPending)
                ?? throw new DomainException("No payment awaiting verification.");
        t.Status = PaymentStatus.Paid;
        o.PaymentStatus = PaymentStatus.Paid;
        if (o.OrderStatus == OrderStatus.Pending) o.OrderStatus = OrderStatus.Confirmed;
        await db.SaveChangesAsync(ct);
        mailer.PaymentReceived(o, await StoreName(ct));
        return OrderDto.From(o);
    }

    public async Task<OrderDto> RejectPaymentAsync(int id, CancellationToken ct)
    {
        var o = await Full.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new DomainException("Order not found.");
        var t = o.Payments.OrderByDescending(p => p.Id).FirstOrDefault(p => p.Status == PaymentStatus.VerificationPending)
                ?? throw new DomainException("No payment awaiting verification.");
        t.Status = PaymentStatus.Rejected;   // frees the TrxID in the unique filtered index
        o.PaymentStatus = PaymentStatus.Rejected;
        await db.SaveChangesAsync(ct);
        return OrderDto.From(o);
    }

    public async Task<OrderDto> SetStatusAsync(int id, OrderStatus status, CancellationToken ct)
    {
        var o = await Full.Include(x => x.Items).FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new DomainException("Order not found.");
        if (o.OrderStatus == OrderStatus.Cancelled && status != OrderStatus.Cancelled) throw new DomainException("A cancelled order cannot be re-opened. Ask the customer to place a new order.");
        if (status == OrderStatus.Cancelled && o.OrderStatus != OrderStatus.Cancelled)
        {
            var ids = o.Items.Select(i => i.VariantId).ToList();
            foreach (var v in await db.Variants.Where(v => ids.Contains(v.Id)).ToListAsync(ct))
                v.StockQuantity += o.Items.Where(i => i.VariantId == v.Id).Sum(i => i.Quantity);
            foreach (var p in o.Payments.Where(p => p.Status == PaymentStatus.VerificationPending)) p.Status = PaymentStatus.Rejected;
            if (o.PaymentStatus == PaymentStatus.VerificationPending) o.PaymentStatus = PaymentStatus.Rejected;
        }
        if (status == OrderStatus.Delivered && o.PaymentMethod == "cod")
        {
            o.PaymentStatus = PaymentStatus.Paid;
            foreach (var p in o.Payments) p.Status = PaymentStatus.Paid;
        }
        var justDelivered = status == OrderStatus.Delivered && o.OrderStatus != OrderStatus.Delivered;
        o.OrderStatus = status;
        await db.SaveChangesAsync(ct);
        if (justDelivered) mailer.Delivered(o, await StoreName(ct));
        return OrderDto.From(o);
    }

    private Task<string> StoreName(CancellationToken ct) => db.StoreSettings.Select(x => x.StoreName).FirstAsync(ct);

    private static bool IsUniqueViolation(DbUpdateException ex) => ex.InnerException is PostgresException { SqlState: "23505" };
}
