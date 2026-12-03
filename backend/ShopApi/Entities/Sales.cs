namespace ShopApi.Entities;

public enum OrderStatus { Pending, Confirmed, Processing, Shipped, Delivered, Cancelled }
public enum PaymentStatus { Unpaid, VerificationPending, Paid, Rejected }
public enum DeliveryArea { InsideDhaka, OutsideDhaka }

public class Order
{
    public int Id { get; set; }
    public string OrderNumber { get; set; } = "";
    public int? CustomerId { get; set; }              // set when ordered while signed in
    public string CustomerName { get; set; } = "";
    public string Phone { get; set; } = "";
    public string? CustomerEmail { get; set; }       // optional; receives order updates
    public DeliveryArea DeliveryArea { get; set; }
    public string Address { get; set; } = "";
    public string? Note { get; set; }
    public decimal Subtotal { get; set; }
    public decimal DeliveryCharge { get; set; }
    public decimal TotalAmount { get; set; }
    public OrderStatus OrderStatus { get; set; } = OrderStatus.Pending;
    public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.Unpaid;
    public string PaymentMethod { get; set; } = "";   // "bkash" | "cod" | future gateways
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<OrderItem> Items { get; set; } = new();
    public List<PaymentTransaction> Payments { get; set; } = new();
}

/// <summary>Snapshot of what was bought (no FK to product so catalog edits never break history).</summary>
public class OrderItem
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public int ProductId { get; set; }
    public int VariantId { get; set; }
    public string ProductName { get; set; } = "";
    public string VariantLabel { get; set; } = "";
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
}

public class PaymentTransaction
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public Order? Order { get; set; }
    public string Method { get; set; } = "";
    public string? SenderNumber { get; set; }
    public string? TransactionId { get; set; }     // bKash TrxID; null for COD
    public decimal Amount { get; set; }
    public PaymentStatus Status { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
