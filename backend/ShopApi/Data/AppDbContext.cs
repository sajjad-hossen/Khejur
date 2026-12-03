using Microsoft.EntityFrameworkCore;
using ShopApi.Entities;

namespace ShopApi.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductVariant> Variants => Set<ProductVariant>();
    public DbSet<Banner> Banners => Set<Banner>();
    public DbSet<HomeSection> HomeSections => Set<HomeSection>();
    public DbSet<StoreSetting> StoreSettings => Set<StoreSetting>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<PaymentTransaction> PaymentTransactions => Set<PaymentTransaction>();
    public DbSet<AdminUser> AdminUsers => Set<AdminUser>();

    public DbSet<Customer> Customers => Set<Customer>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Category>().HasIndex(x => x.Slug).IsUnique();
        b.Entity<Product>(e =>
        {
            e.HasIndex(x => x.Slug).IsUnique();
            e.HasOne(x => x.Category).WithMany(c => c.Products).HasForeignKey(x => x.CategoryId).OnDelete(DeleteBehavior.Restrict);
            e.HasMany(x => x.Variants).WithOne().HasForeignKey(v => v.ProductId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<ProductVariant>(e =>
        {
            e.Property(x => x.Price).HasPrecision(12, 2);
            e.Property(x => x.DiscountPrice).HasPrecision(12, 2);
            e.Ignore(x => x.EffectivePrice);
        });

        b.Entity<Order>(e =>
        {
            e.HasIndex(x => x.OrderNumber).IsUnique();
            e.Property(x => x.Subtotal).HasPrecision(12, 2);
            e.Property(x => x.DeliveryCharge).HasPrecision(12, 2);
            e.Property(x => x.TotalAmount).HasPrecision(12, 2);
            e.Property(x => x.OrderStatus).HasConversion<string>().HasMaxLength(24);
            e.Property(x => x.PaymentStatus).HasConversion<string>().HasMaxLength(24);
            e.Property(x => x.DeliveryArea).HasConversion<string>().HasMaxLength(24);
            e.HasMany(x => x.Items).WithOne().HasForeignKey(i => i.OrderId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(x => x.Payments).WithOne(p => p.Order).HasForeignKey(p => p.OrderId).OnDelete(DeleteBehavior.Cascade);
        });
        b.Entity<OrderItem>().Property(x => x.UnitPrice).HasPrecision(12, 2);

        b.Entity<PaymentTransaction>(e =>
        {
            e.Property(x => x.Amount).HasPrecision(12, 2);
            e.Property(x => x.Status).HasConversion<string>().HasMaxLength(24);
            // Prevent duplicate TrxIDs, but let a rejected TrxID be re-used / re-entered.
            e.HasIndex(x => x.TransactionId)
             .IsUnique()
             .HasFilter("\"TransactionId\" IS NOT NULL AND \"Status\" <> 'Rejected'");
        });

        b.Entity<Customer>(e => { e.HasIndex(x => x.Phone).IsUnique(); e.HasIndex(x => x.Email).IsUnique(); });
        b.Entity<Order>().HasIndex(x => x.CustomerId);

        b.Entity<AdminUser>().HasIndex(x => x.Username).IsUnique();
    }
}
