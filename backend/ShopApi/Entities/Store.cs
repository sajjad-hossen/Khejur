namespace ShopApi.Entities;

/// <summary>Single-row table (Id = 1) holding every store-wide setting.</summary>
public class StoreSetting
{
    public int Id { get; set; } = 1;
    public string StoreName { get; set; } = "My Store";
    public string? Tagline { get; set; }
    public string? LogoUrl { get; set; }
    public string? AnnouncementText { get; set; }
    public string? Hotline { get; set; }
    public string? WhatsAppNumber { get; set; }     // digits with country code, e.g. 8801700000000
    public string? FooterAbout { get; set; }
    public string? Address { get; set; }
    public string CurrencySymbol { get; set; } = "৳";

    public bool BkashEnabled { get; set; } = true;
    public string? BkashNumber { get; set; }
    public string BkashAccountType { get; set; } = "Personal"; // Personal | Merchant
    public bool CodEnabled { get; set; } = true;

    public decimal DeliveryInsideDhaka { get; set; } = 60;
    public decimal DeliveryOutsideDhaka { get; set; } = 120;
    public decimal FreeDeliveryAbove { get; set; }  // 0 = disabled
    public int LowStockThreshold { get; set; } = 5;

    // info pages, editable in admin
    public string? ContactText { get; set; }
    public string? ReturnPolicy { get; set; }
    public string? RefundPolicy { get; set; }
    public string? PrivacyPolicy { get; set; }
}

public class AdminUser
{
    public int Id { get; set; }
    public string Username { get; set; } = "";
    public string PasswordHash { get; set; } = "";
}
