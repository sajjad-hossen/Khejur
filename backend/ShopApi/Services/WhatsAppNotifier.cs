using System.Net.Http.Headers;
using ShopApi.DTOs;

namespace ShopApi.Services;

/// <summary>
/// Alerts the shop owner on WhatsApp (Meta WhatsApp Cloud API) when an order is placed.
/// Off until WhatsApp:Token, WhatsApp:PhoneNumberId and WhatsApp:To are configured.
/// A failed alert is only logged: it never fails or delays the customer's order.
/// </summary>
public class WhatsAppNotifier(IConfiguration cfg, ILogger<WhatsAppNotifier> log)
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };

    public void NewOrder(OrderDto order) => _ = Task.Run(() => SendAsync(order));

    private async Task SendAsync(OrderDto o)
    {
        try
        {
            var c = cfg.GetSection("WhatsApp");
            string? token = c["Token"], phoneId = c["PhoneNumberId"], to = c["To"];
            if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(phoneId) || string.IsNullOrWhiteSpace(to)) return;

            var baseUrl = c["BaseUrl"] is { Length: > 0 } b ? b : "https://graph.facebook.com/v23.0";
            var items = string.Join(", ", o.Items.Select(i => $"{i.ProductName} {i.VariantLabel} x{i.Quantity}"));
            if (items.Length > 600) items = items[..600] + "...";
            // Order of values = {{1}}..{{6}} in the approved message template. Template values may not contain new lines.
            var values = new[] { o.OrderNumber, o.CustomerName, o.Phone, items, o.TotalAmount.ToString("0"), o.PaymentMethod }
                .Select(v => new { type = "text", text = string.Join(' ', v.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries)) });

            // several recipients: comma separated
            foreach (var number in to.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                using var req = new HttpRequestMessage(HttpMethod.Post, $"{baseUrl}/{phoneId}/messages")
                {
                    Content = JsonContent.Create(new
                    {
                        messaging_product = "whatsapp",
                        to = number,
                        type = "template",
                        template = new
                        {
                            name = c["Template"] is { Length: > 0 } t ? t : "new_order",
                            language = new { code = c["Language"] is { Length: > 0 } l ? l : "en" },
                            components = new[] { new { type = "body", parameters = values } },
                        },
                    }),
                };
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
                using var res = await Http.SendAsync(req);
                if (!res.IsSuccessStatusCode)
                    log.LogWarning("WhatsApp alert for {Order} failed: {Status} {Body}", o.OrderNumber, (int)res.StatusCode, await res.Content.ReadAsStringAsync());
            }
        }
        catch (Exception ex) { log.LogWarning(ex, "WhatsApp alert for {Order} failed", o.OrderNumber); }
    }
}
