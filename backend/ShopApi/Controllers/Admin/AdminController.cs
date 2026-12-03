using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShopApi.Data;
using ShopApi.DTOs;
using ShopApi.Entities;
using ShopApi.Services;

namespace ShopApi.Controllers.Admin;

[ApiController, Route("api/admin")]
public class AuthController(AppDbContext db, TokenService tokens) : ControllerBase
{
    [HttpPost("login"), Microsoft.AspNetCore.RateLimiting.EnableRateLimiting("auth")]
    public async Task<IActionResult> Login(LoginRequest r)
    {
        var u = await db.AdminUsers.FirstOrDefaultAsync(x => x.Username == r.Username);
        if (u is null || !BCrypt.Net.BCrypt.Verify(r.Password, u.PasswordHash))
            return Unauthorized(new { message = "Invalid username or password." });
        return Ok(new { token = tokens.Create(u.Username), username = u.Username });
    }
}

[ApiController, Route("api/admin"), Authorize(Roles = "Admin")]
public class AdminController(AppDbContext db, OrderService orders, IWebHostEnvironment env) : ControllerBase
{
    // ---------- dashboard ----------
    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard()
    {
        var today = DateTime.UtcNow.Date;
        var s = await db.StoreSettings.AsNoTracking().FirstAsync();
        var low = await db.Variants.AsNoTracking()
            .Where(v => v.StockQuantity <= s.LowStockThreshold)
            .Join(db.Products.Where(p => p.IsActive), v => v.ProductId, p => p.Id,
                  (v, p) => new { productId = p.Id, product = p.Name, variant = v.Label, stock = v.StockQuantity })
            .OrderBy(x => x.stock).Take(20).ToListAsync();
        return Ok(new
        {
            todayOrders = await db.Orders.CountAsync(o => o.CreatedAt >= today),
            totalOrders = await db.Orders.CountAsync(),
            pendingVerifications = await db.Orders.CountAsync(o => o.PaymentStatus == PaymentStatus.VerificationPending && o.OrderStatus != OrderStatus.Cancelled),
            confirmedOrders = await db.Orders.CountAsync(o => o.OrderStatus == OrderStatus.Confirmed),
            deliveredOrders = await db.Orders.CountAsync(o => o.OrderStatus == OrderStatus.Delivered),
            totalRevenue = await db.Orders.Where(o => o.PaymentStatus == PaymentStatus.Paid && o.OrderStatus != OrderStatus.Cancelled).SumAsync(o => (decimal?)o.TotalAmount) ?? 0,
            lowStock = low,
        });
    }

    // ---------- orders ----------
    [HttpGet("orders")]
    public async Task<IActionResult> Orders(OrderStatus? orderStatus, PaymentStatus? paymentStatus, string? q, int page = 1, int pageSize = 30)
    {
        var query = db.Orders.AsNoTracking().Include(o => o.Items).Include(o => o.Payments).AsQueryable();
        if (orderStatus is not null) query = query.Where(o => o.OrderStatus == orderStatus);
        if (paymentStatus is not null) query = query.Where(o => o.PaymentStatus == paymentStatus);
        if (!string.IsNullOrWhiteSpace(q))
        {
            var t = $"%{q.Trim()}%";
            query = query.Where(o => EF.Functions.ILike(o.OrderNumber, t) || EF.Functions.ILike(o.Phone, t) || EF.Functions.ILike(o.CustomerName, t)
                                  || o.Payments.Any(p => p.TransactionId != null && EF.Functions.ILike(p.TransactionId, t)));
        }
        pageSize = Math.Clamp(pageSize, 1, 100); page = Math.Max(1, page);
        var total = await query.CountAsync();
        var items = await query.OrderByDescending(o => o.Id).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
        return Ok(new PagedResult<OrderDto>(items.Select(OrderDto.From).ToList(), total, page, pageSize));
    }

    [HttpPost("orders/{id:int}/approve-payment")]
    public async Task<IActionResult> Approve(int id, CancellationToken ct) => Ok(await orders.ApprovePaymentAsync(id, ct));

    [HttpPost("orders/{id:int}/reject-payment")]
    public async Task<IActionResult> Reject(int id, CancellationToken ct) => Ok(await orders.RejectPaymentAsync(id, ct));

    [HttpPut("orders/{id:int}/status")]
    public async Task<IActionResult> Status(int id, StatusRequest r, CancellationToken ct) => Ok(await orders.SetStatusAsync(id, r.Status, ct));

    // ---------- products ----------
    [HttpGet("products")]
    public async Task<IActionResult> Products(string? q, int? categoryId)
    {
        var query = db.Products.AsNoTracking().Include(p => p.Category).Include(p => p.Variants).AsQueryable();
        if (categoryId is not null) query = query.Where(p => p.CategoryId == categoryId);
        if (!string.IsNullOrWhiteSpace(q)) query = query.Where(p => EF.Functions.ILike(p.Name, $"%{q.Trim()}%"));
        return Ok(await query.OrderByDescending(p => p.Id).ToListAsync());
    }

    [HttpPost("products")]
    public async Task<IActionResult> CreateProduct(ProductInput i)
    {
        var p = new Product();
        await Apply(p, i);
        db.Products.Add(p);
        await db.SaveChangesAsync();
        return Ok(p);
    }

    [HttpPut("products/{id:int}")]
    public async Task<IActionResult> UpdateProduct(int id, ProductInput i)
    {
        var p = await db.Products.Include(x => x.Variants).FirstOrDefaultAsync(x => x.Id == id);
        if (p is null) return NotFound();
        await Apply(p, i);
        await db.SaveChangesAsync();
        return Ok(p);
    }

    [HttpDelete("products/{id:int}")]
    public async Task<IActionResult> DeleteProduct(int id)
    {
        var p = await db.Products.FindAsync(id);
        if (p is null) return NotFound();
        db.Products.Remove(p); await db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>Quick toggles from the product list: ?active=true / ?featured=true / ?variantId=1&inStock=false</summary>
    [HttpPatch("products/{id:int}/toggle")]
    public async Task<IActionResult> Toggle(int id, bool? active, bool? featured, int? variantId, bool? inStock)
    {
        var p = await db.Products.Include(x => x.Variants).FirstOrDefaultAsync(x => x.Id == id);
        if (p is null) return NotFound();
        if (active is not null) p.IsActive = active.Value;
        if (featured is not null) p.IsFeatured = featured.Value;
        if (variantId is not null && inStock is not null) { var v = p.Variants.FirstOrDefault(x => x.Id == variantId); if (v != null) v.IsInStock = inStock.Value; }
        await db.SaveChangesAsync();
        return Ok(p);
    }

    private async Task Apply(Product p, ProductInput i)
    {
        if (string.IsNullOrWhiteSpace(i.Name)) throw new DomainException("Product name is required.");
        if (!await db.Categories.AnyAsync(c => c.Id == i.CategoryId)) throw new DomainException("Select a valid category.");
        if (i.Variants is not { Count: > 0 }) throw new DomainException("Add at least one variant (e.g. 500g, 1kg, Box).");
        if (i.Variants.Any(v => string.IsNullOrWhiteSpace(v.Label) || v.Price <= 0)) throw new DomainException("Every variant needs a label and a price above 0.");

        p.Name = i.Name.Trim(); p.Description = i.Description; p.Origin = i.Origin; p.ImageUrl = i.ImageUrl;
        p.CategoryId = i.CategoryId; p.IsFeatured = i.IsFeatured; p.IsActive = i.IsActive;

        var baseSlug = Slug.Make(string.IsNullOrWhiteSpace(i.Slug) ? i.Name : i.Slug);
        var slug = baseSlug; var n = 2;
        while (await db.Products.AnyAsync(x => x.Slug == slug && x.Id != p.Id)) slug = $"{baseSlug}-{n++}";
        p.Slug = slug;

        var keep = i.Variants.Where(v => v.Id > 0).Select(v => v.Id).ToHashSet();
        foreach (var gone in p.Variants.Where(v => !keep.Contains(v.Id)).ToList()) db.Variants.Remove(gone);
        foreach (var v in i.Variants)
        {
            var e = v.Id > 0 ? p.Variants.FirstOrDefault(x => x.Id == v.Id) : null;
            if (e is null) { e = new ProductVariant(); p.Variants.Add(e); }
            e.Label = v.Label.Trim(); e.Price = v.Price; e.DiscountPrice = v.DiscountPrice is > 0 ? v.DiscountPrice : null;
            e.StockQuantity = Math.Max(0, v.StockQuantity); e.IsInStock = v.IsInStock; e.SortOrder = v.SortOrder;
        }
    }

    // ---------- settings ----------
    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings() => Ok(await db.StoreSettings.AsNoTracking().FirstAsync());

    [HttpPut("settings")]
    public async Task<IActionResult> PutSettings(StoreSetting s)
    {
        var e = await db.StoreSettings.FirstAsync();
        s.Id = e.Id;
        if (s.BkashAccountType is not ("Personal" or "Merchant")) s.BkashAccountType = "Personal";
        db.Entry(e).CurrentValues.SetValues(s);
        await db.SaveChangesAsync();
        return Ok(e);
    }

    // ---------- image upload ----------
    [HttpPost("upload")]
    [RequestSizeLimit(6_000_000)]
    public async Task<IActionResult> Upload(IFormFile file)
    {
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (ext is not (".jpg" or ".jpeg" or ".png" or ".webp" or ".gif")) throw new DomainException("Only JPG, PNG, WEBP or GIF images are allowed.");
        if (file.Length is 0 or > 5_000_000) throw new DomainException("Image must be under 5 MB.");
        var dir = Path.Combine(env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot"), "uploads");
        Directory.CreateDirectory(dir);
        var name = $"{Guid.NewGuid():N}{ext}";
        await using (var fs = System.IO.File.Create(Path.Combine(dir, name))) await file.CopyToAsync(fs);
        return Ok(new { url = $"/uploads/{name}" });
    }
}
