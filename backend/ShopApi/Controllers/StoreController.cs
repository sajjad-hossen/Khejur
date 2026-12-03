using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShopApi.Data;
using ShopApi.DTOs;
using ShopApi.Services;

namespace ShopApi.Controllers;

/// <summary>Public, read-only catalog endpoints used by the storefront.</summary>
[ApiController, Route("api/store")]
public class StoreController(AppDbContext db) : ControllerBase
{
    [HttpGet("settings")]
    public async Task<IActionResult> Settings() => Ok(await db.StoreSettings.AsNoTracking().FirstAsync());

    [HttpGet("categories")]
    public async Task<IActionResult> Categories() =>
        Ok(await db.Categories.AsNoTracking().Where(c => c.IsActive).OrderBy(c => c.SortOrder).ThenBy(c => c.Name).ToListAsync());

    [HttpGet("banners")]
    public async Task<IActionResult> Banners() =>
        Ok(await db.Banners.AsNoTracking().Where(b => b.IsActive).OrderBy(b => b.SortOrder).ToListAsync());

    private IQueryable<Entities.Product> Visible =>
        db.Products.AsNoTracking().Include(p => p.Category).Include(p => p.Variants)
          .Where(p => p.IsActive && p.Category!.IsActive);

    [HttpGet("home")]
    public async Task<IActionResult> Home()
    {
        var sections = await db.HomeSections.AsNoTracking().Where(s => s.IsActive).OrderBy(s => s.SortOrder).ToListAsync();
        var cats = await db.Categories.AsNoTracking().ToDictionaryAsync(c => c.Id);
        var result = new List<HomeSectionDto>();
        foreach (var s in sections)
        {
            var q = Visible;
            if (s.Type == "Category" && s.CategoryId is int cid) q = q.Where(p => p.CategoryId == cid);
            else if (s.Type == "Featured") q = q.Where(p => p.IsFeatured);
            var items = await q.OrderByDescending(p => p.CreatedAt).Take(s.ItemCount).ToListAsync();
            if (items.Count == 0) continue;
            var slug = s.Type == "Category" && s.CategoryId is int c && cats.TryGetValue(c, out var cat) ? cat.Slug : null;
            result.Add(new HomeSectionDto(s.Id, s.Title, slug, items.Select(ProductDto.From).ToList()));
        }
        return Ok(result);
    }

    [HttpGet("products")]
    public async Task<IActionResult> Products(string? category, string? search, bool? featured, int page = 1, int pageSize = 24)
    {
        var q = Visible;
        if (!string.IsNullOrWhiteSpace(category)) q = q.Where(p => p.Category!.Slug == category);
        if (featured == true) q = q.Where(p => p.IsFeatured);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = $"%{search.Trim()}%";
            q = q.Where(p => EF.Functions.ILike(p.Name, term) || EF.Functions.ILike(p.Category!.Name, term));
        }
        pageSize = Math.Clamp(pageSize, 1, 60); page = Math.Max(1, page);
        var total = await q.CountAsync();
        var items = await q.OrderByDescending(p => p.IsFeatured).ThenByDescending(p => p.CreatedAt)
            .Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
        return Ok(new PagedResult<ProductDto>(items.Select(ProductDto.From).ToList(), total, page, pageSize));
    }

    [HttpGet("products/{slug}")]
    public async Task<IActionResult> Product(string slug)
    {
        var p = await Visible.FirstOrDefaultAsync(x => x.Slug == slug);
        return p is null ? NotFound() : Ok(ProductDto.From(p));
    }
}

[ApiController, Route("api/orders")]
public class OrdersController(OrderService orders, WhatsAppNotifier whatsApp, TokenService tokens, AppDbContext db) : ControllerBase
{
    [HttpPost]
    public async Task<IActionResult> Place(PlaceOrderRequest r, CancellationToken ct)
    {
        var customer = await tokens.CurrentCustomer(User, db); // null = guest checkout
        var order = await orders.PlaceAsync(string.IsNullOrWhiteSpace(r.Email) ? r with { Email = customer?.Email } : r, customer?.Id, ct);
        whatsApp.NewOrder(order);
        return Ok(order);
    }

    [HttpGet("track")]
    public async Task<IActionResult> Track(string orderNumber, string phone, CancellationToken ct)
    {
        var o = await orders.TrackAsync(orderNumber, phone, ct);
        return o is null ? NotFound(new { message = "No order found with that Order Number and Phone." }) : Ok(o);
    }

    [HttpPost("resubmit-payment")]
    public async Task<IActionResult> Resubmit(ResubmitPaymentRequest r, CancellationToken ct) => Ok(await orders.ResubmitAsync(r, ct));
}
