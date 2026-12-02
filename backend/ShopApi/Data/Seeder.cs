using Microsoft.EntityFrameworkCore;
using ShopApi.Entities;

namespace ShopApi.Data;

/// <summary>Demo data only. Everything here is editable from /admin; nothing in the code depends on it.</summary>
public static class Seeder
{
    public static async Task SeedAsync(AppDbContext db, IConfiguration cfg)
    {
        await db.Database.EnsureCreatedAsync();

        if (!await db.AdminUsers.AnyAsync())
        {
            db.AdminUsers.Add(new AdminUser
            {
                Username = cfg["Admin:Username"] ?? "admin",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(cfg["Admin:Password"] ?? "Admin@12345")
            });
        }

        if (!await db.StoreSettings.AnyAsync())
        {
            db.StoreSettings.Add(new StoreSetting
            {
                StoreName = "Khejur Bazar",
                Tagline = "Authentic dates, nuts & seasonal specialties",
                AnnouncementText = "🌙 Ramadan special delivery across Bangladesh · Order before 8 PM for next-day delivery",
                Hotline = "01700-000000",
                WhatsAppNumber = "8801700000000",
                BkashNumber = "01700000000",
                BkashAccountType = "Personal",
                FooterAbout = "We source authentic, quality products and deliver them fresh to your doorstep.",
                Address = "Dhaka, Bangladesh",
            });
        }

        if (!await db.Categories.AnyAsync())
        {
            var cats = new[]
            {
                new Category { Name = "Premium Dates", Slug = "premium-dates", Icon = "🌴", SortOrder = 1 },
                new Category { Name = "Nuts & Seeds", Slug = "nuts-seeds", Icon = "🥜", SortOrder = 2 },
                new Category { Name = "Honey & Ghee", Slug = "honey-ghee", Icon = "🍯", SortOrder = 3 },
                new Category { Name = "Seasonal Mangoes", Slug = "seasonal-mangoes", Icon = "🥭", SortOrder = 4 },
                new Category { Name = "Ramadan Combos", Slug = "ramadan-combos", Icon = "🌙", SortOrder = 5 },
            };
            db.Categories.AddRange(cats);
            await db.SaveChangesAsync();
            int C(string slug) => cats.First(c => c.Slug == slug).Id;

            ProductVariant V(string l, decimal p, decimal? d, int s, int o) => new() { Label = l, Price = p, DiscountPrice = d, StockQuantity = s, SortOrder = o };
            db.Products.AddRange(
                new Product { Name = "Ajwa Dates (Madinah)", Slug = "ajwa-dates", CategoryId = C("premium-dates"), IsFeatured = true, Origin = "Madinah, Saudi Arabia", Description = "Soft, rich and naturally sweet Ajwa dates, carefully graded and packed.", Variants = { V("500g", 1400, 1250, 40, 1), V("1kg", 2700, null, 500, 2), V("3kg Pack", 8100, 7200, 200, 3), V("6kg Pack", 16200, 13800, 100, 4), V("9kg Pack", 24300, 20000, 60, 5), V("Gift Box", 3200, null, 10, 6) } },
                new Product { Name = "Medjool Dates (Jumbo)", Slug = "medjool-dates", CategoryId = C("premium-dates"), IsFeatured = true, Origin = "Jordan", Description = "Large, caramel-like Medjool dates — the king of dates.", Variants = { V("500g", 1100, 990, 50, 1), V("1kg", 2100, 1890, 30, 2) } },
                new Product { Name = "Sukkari Dates", Slug = "sukkari-dates", CategoryId = C("premium-dates"), Origin = "Al-Qassim, Saudi Arabia", Description = "Golden, crunchy-soft and sweet as sugar.", Variants = { V("500g", 750, 690, 60, 1), V("1kg", 1450, 1300, 35, 2) } },
                new Product { Name = "Cashew Nuts (W320)", Slug = "cashew-nuts", CategoryId = C("nuts-seeds"), IsFeatured = true, Origin = "Vietnam", Description = "Whole, crunchy, lightly sweet cashews.", Variants = { V("250g", 480, 440, 80, 1), V("500g", 920, 850, 45, 2), V("1kg", 1750, 1600, 20, 3) } },
                new Product { Name = "Honey Nuts (Mixed)", Slug = "honey-nuts", CategoryId = C("nuts-seeds"), Origin = "Local blend", Description = "Roasted mixed nuts coated in pure honey.", Variants = { V("250g", 420, null, 40, 1), V("500g", 800, 750, 25, 2) } },
                new Product { Name = "Pure Sundarban Honey", Slug = "sundarban-honey", CategoryId = C("honey-ghee"), IsFeatured = true, Origin = "Sundarbans, Bangladesh", Description = "Raw, unprocessed forest honey.", Variants = { V("500ml Jar", 750, 690, 30, 1), V("1L Jar", 1400, 1290, 20, 2) } },
                new Product { Name = "Rajshahi Himsagar Mango", Slug = "rajshahi-mango", CategoryId = C("seasonal-mangoes"), IsFeatured = true, Origin = "Rajshahi, Bangladesh", Description = "Chemical-free Himsagar mangoes, delivered fresh in season.", Variants = { V("5kg Box", 950, 850, 60, 1), V("10kg Box", 1850, 1650, 40, 2), V("20kg Crate", 3600, 3300, 15, 3) } },
                new Product { Name = "Ramadan Combo Box", Slug = "ramadan-combo-box", CategoryId = C("ramadan-combos"), IsFeatured = true, Origin = "Curated selection", Description = "Dates, nuts, honey and more — everything for a blessed iftar.", Variants = { V("Regular Box", 2500, 2250, 30, 1), V("Family Box", 4800, 4300, 15, 2) } }
            );

            db.Banners.Add(new Banner { Title = "Ramadan Special Offers", Subtitle = "Premium dates, nuts & combo boxes — up to 15% off", ButtonText = "Shop Now", LinkUrl = "/shop?category=ramadan-combos", BgColor = "#15803D", SortOrder = 1 });
            db.Banners.Add(new Banner { Title = "Fresh Seasonal Mangoes", Subtitle = "Straight from the orchards of Rajshahi", ButtonText = "Order Now", LinkUrl = "/shop?category=seasonal-mangoes", BgColor = "#EA580C", SortOrder = 2 });

            db.HomeSections.AddRange(
                new HomeSection { Title = "Top Selling", Type = "Featured", ItemCount = 8, SortOrder = 1 },
                new HomeSection { Title = "Premium Dates", Type = "Category", CategoryId = C("premium-dates"), ItemCount = 4, SortOrder = 2 },
                new HomeSection { Title = "Nuts & Dry Fruits", Type = "Category", CategoryId = C("nuts-seeds"), ItemCount = 4, SortOrder = 3 },
                new HomeSection { Title = "Seasonal Mangoes", Type = "Category", CategoryId = C("seasonal-mangoes"), ItemCount = 4, SortOrder = 4 }
            );
        }

        await db.SaveChangesAsync();
    }
}
