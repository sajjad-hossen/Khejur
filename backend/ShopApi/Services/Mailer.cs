using System.Net;
using System.Net.Mail;
using ShopApi.Entities;

namespace ShopApi.Services;

/// <summary>
/// All outgoing email, by SMTP (Smtp:Host, Port, Username, Password, From).
/// Without SMTP the message is written to the API log, but only when the storefront runs on localhost.
/// Sending happens in the background: a mail failure never fails or delays a request.
/// </summary>
public class Mailer(IConfiguration cfg, ILogger<Mailer> log)
{
    public string FrontendUrl => (cfg["FrontendUrl"] is { Length: > 0 } u ? u : "http://localhost:5173").TrimEnd('/');

    public void PasswordReset(string email, string link) => Send(email, "Reset your password / পাসওয়ার্ড রিসেট",
        $"Use this link to set a new password. It works once and expires in 30 minutes.\n\n{link}\n\nIf you did not ask for this, ignore this email.");

    public void OrderPlaced(Order o, string store) => OrderMail(o, store,
        "Order received / অর্ডার গ্রহণ করা হয়েছে",
        "আমরা আপনার অর্ডার পেয়েছি। ধন্যবাদ!\nWe have received your order. Thank you!" +
        (o.PaymentMethod == "bkash" ? "\n\nআপনার বিকাশ পেমেন্ট যাচাই করা হচ্ছে।\nWe are verifying your bKash payment." : ""));

    public void PaymentReceived(Order o, string store) => OrderMail(o, store,
        "Payment confirmed / পেমেন্ট নিশ্চিত হয়েছে",
        "আপনার পেমেন্ট নিশ্চিত হয়েছে।\nYour payment has been confirmed.");

    public void Delivered(Order o, string store) => OrderMail(o, store,
        "Order delivered / অর্ডার ডেলিভারি হয়েছে",
        "আপনার অর্ডার ডেলিভারি করা হয়েছে। আমাদের সাথে কেনাকাটার জন্য ধন্যবাদ!\nYour order has been delivered. Thank you for shopping with us!" +
        (o.PaymentMethod == "cod" ? "\n\nক্যাশ অন ডেলিভারি পেমেন্ট গ্রহণ করা হয়েছে।\nYour cash on delivery payment has been received." : ""));

    // Deliberately leaves out text typed by the customer (name, address, note): guests can enter any email address.
    private void OrderMail(Order o, string store, string subject, string message)
    {
        if (string.IsNullOrWhiteSpace(o.CustomerEmail)) return;
        var items = string.Join("\n", o.Items.Select(i => $"- {i.ProductName} {i.VariantLabel} x {i.Quantity} = {i.UnitPrice * i.Quantity:0} Tk"));
        Send(o.CustomerEmail, $"{subject} - {o.OrderNumber}",
            $"{message}\n\nOrder: {o.OrderNumber}\n{items}\nDelivery: {o.DeliveryCharge:0} Tk\nTotal: {o.TotalAmount:0} Tk\n\nTrack your order: {FrontendUrl}/track-order\n\n{store}");
    }

    private void Send(string to, string subject, string body) => _ = Task.Run(async () =>
    {
        try
        {
            var s = cfg.GetSection("Smtp");
            if (string.IsNullOrWhiteSpace(s["Host"]))
            {
                if (new Uri(FrontendUrl).IsLoopback) log.LogWarning("SMTP not configured. Email to {To}: {Subject}\n{Body}", to, subject, body);
                else log.LogError("SMTP not configured: email '{Subject}' was not sent.", subject);
                return;
            }
            using var client = new SmtpClient(s["Host"], int.TryParse(s["Port"], out var port) ? port : 587)
            { EnableSsl = true, Credentials = new NetworkCredential(s["Username"], s["Password"]) };
            using var msg = new MailMessage(s["From"] is { Length: > 0 } f ? f : s["Username"]!, to, subject, body);
            await client.SendMailAsync(msg);
        }
        catch (Exception ex) { log.LogError(ex, "Email '{Subject}' failed", subject); }
    });
}
