using ShopApi.Entities;

namespace ShopApi.Interfaces;

public record PaymentRequest(string? SenderNumber, string? TransactionId);

/// <summary>
/// One implementation per payment method. OrderService picks the processor whose Method matches the
/// request, so adding the official bKash PGW (or Nagad/SSLCommerz) later = add a class + register it in DI.
/// Order placement logic never changes.
/// </summary>
public interface IPaymentProcessor
{
    string Method { get; }

    /// <summary>Validates the input, sets order.PaymentStatus and returns the transaction record to store.
    /// Throws DomainException for invalid input.</summary>
    Task<PaymentTransaction> CreateAsync(Order order, PaymentRequest request, StoreSetting settings, CancellationToken ct);
}
