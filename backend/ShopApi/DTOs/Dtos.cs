using ShopApi.Entities;

namespace ShopApi.DTOs;

public record VariantDto(int Id, string Label, decimal Price, decimal? DiscountPrice, decimal EffectivePrice, int Stock, bool InStock);

public record ProductDto(int Id, string Name, string Slug, string? Description, string? Origin, string? ImageUrl,
    string CategoryName, string CategorySlug, bool IsFeatured, List<VariantDto> Variants)
{
    public static ProductDto From(Product p) => new(p.Id, p.Name, p.Slug, p.Description, p.Origin, p.ImageUrl,
        p.Category?.Name ?? "", p.Category?.Slug ?? "", p.IsFeatured,
        p.Variants.OrderBy(v => v.SortOrder).ThenBy(v => v.Price)
            .Select(v => new VariantDto(v.Id, v.Label, v.Price, v.DiscountPrice, v.EffectivePrice, v.StockQuantity, v.IsInStock && v.StockQuantity > 0)).ToList());
}

public record HomeSectionDto(int Id, string Title, string? CategorySlug, List<ProductDto> Products);

public record PagedResult<T>(List<T> Items, int Total, int Page, int PageSize);

// ---- Orders ----
public record OrderItemInput(int VariantId, int Quantity);

public record PlaceOrderRequest(string CustomerName, string Phone, DeliveryArea DeliveryArea, string Address, string? Note,
    string PaymentMethod, string? SenderNumber, string? TransactionId, List<OrderItemInput> Items, string? Email = null);

public record ResubmitPaymentRequest(string OrderNumber, string Phone, string SenderNumber, string TransactionId);

public record OrderItemDto(string ProductName, string VariantLabel, decimal UnitPrice, int Quantity);

public record OrderDto(int Id, string OrderNumber, string CustomerName, string Phone, DeliveryArea DeliveryArea, string Address, string? Note,
    decimal Subtotal, decimal DeliveryCharge, decimal TotalAmount, OrderStatus OrderStatus, PaymentStatus PaymentStatus, string PaymentMethod,
    DateTime CreatedAt, string? SenderBkashNumber, string? TransactionId, List<OrderItemDto> Items)
{
    public static OrderDto From(Order o)
    {
        var pay = o.Payments.OrderByDescending(p => p.Id).FirstOrDefault();
        return new(o.Id, o.OrderNumber, o.CustomerName, o.Phone, o.DeliveryArea, o.Address, o.Note, o.Subtotal, o.DeliveryCharge,
            o.TotalAmount, o.OrderStatus, o.PaymentStatus, o.PaymentMethod, o.CreatedAt, pay?.SenderNumber, pay?.TransactionId,
            o.Items.Select(i => new OrderItemDto(i.ProductName, i.VariantLabel, i.UnitPrice, i.Quantity)).ToList());
    }
}

// ---- Customer accounts ----
public record RegisterRequest(string Name, string Phone, string Email, string Password);
public record CustomerLoginRequest(string Identifier, string Password);
public record ForgotPasswordRequest(string Email);
public record ResetPasswordRequest(string Token, string Password);
public record CustomerDto(string Name, string Phone, string Email);

// ---- Admin ----
public record LoginRequest(string Username, string Password);
public record StatusRequest(OrderStatus Status);

public record VariantInput(int Id, string Label, decimal Price, decimal? DiscountPrice, int StockQuantity, bool IsInStock, int SortOrder);

public record ProductInput(string Name, string? Slug, string? Description, string? Origin, string? ImageUrl, int CategoryId,
    bool IsFeatured, bool IsActive, List<VariantInput> Variants);
