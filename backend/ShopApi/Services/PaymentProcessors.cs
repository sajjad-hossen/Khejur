using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using ShopApi.Data;
using ShopApi.Entities;
using ShopApi.Interfaces;

namespace ShopApi.Services;

public class DomainException(string message) : Exception(message);

public static partial class Validation
{
    [GeneratedRegex(@"^01[3-9]\d{8}$")] public static partial Regex BdPhone();
    [GeneratedRegex(@"^[A-Za-z0-9]{6,20}$")] public static partial Regex TrxId();
}

/// <summary>Customer sends money manually, then submits sender number + TrxID; admin verifies.</summary>
public class ManualBkashProcessor(AppDbContext db) : IPaymentProcessor
{
    public string Method => "bkash";

    public async Task<PaymentTransaction> CreateAsync(Order order, PaymentRequest req, StoreSetting s, CancellationToken ct)
    {
        if (!s.BkashEnabled) throw new DomainException("bKash payment is currently unavailable.");
        var sender = req.SenderNumber?.Trim() ?? "";
        var trx = req.TransactionId?.Trim().ToUpperInvariant() ?? "";
        if (!Validation.BdPhone().IsMatch(sender)) throw new DomainException("Enter a valid sender bKash number (01XXXXXXXXX).");
        if (!Validation.TrxId().IsMatch(trx)) throw new DomainException("Enter a valid bKash Transaction ID (TrxID).");

        if (await db.PaymentTransactions.AnyAsync(p => p.TransactionId == trx && p.Status != PaymentStatus.Rejected, ct))
            throw new DomainException("This TrxID has already been submitted. Please check it and try again.");

        order.PaymentStatus = PaymentStatus.VerificationPending;
        return new PaymentTransaction
        {
            Method = Method, SenderNumber = sender, TransactionId = trx,
            Amount = order.TotalAmount, Status = PaymentStatus.VerificationPending
        };
    }
}

public class CodProcessor : IPaymentProcessor
{
    public string Method => "cod";

    public Task<PaymentTransaction> CreateAsync(Order order, PaymentRequest req, StoreSetting s, CancellationToken ct)
    {
        if (!s.CodEnabled) throw new DomainException("Cash on Delivery is currently unavailable.");
        order.PaymentStatus = PaymentStatus.Unpaid;
        return Task.FromResult(new PaymentTransaction { Method = Method, Amount = order.TotalAmount, Status = PaymentStatus.Unpaid });
    }
}
