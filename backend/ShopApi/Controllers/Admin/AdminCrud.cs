using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ShopApi.Data;
using ShopApi.Entities;
using ShopApi.Services;

namespace ShopApi.Controllers.Admin;

/// <summary>Plain list/create/update/delete for simple entities.</summary>
[ApiController, Authorize(Roles = "Admin")]
public abstract class CrudController<T>(AppDbContext db) : ControllerBase where T : class, IHasId
{
    protected virtual IQueryable<T> Query => db.Set<T>();
    protected virtual void Prepare(T item) { }
    protected virtual Task<string?> CanDelete(T item) => Task.FromResult<string?>(null);

    [HttpGet] public async Task<IActionResult> List() => Ok(await Query.AsNoTracking().OrderBy(x => x.Id).ToListAsync());

    [HttpPost]
    public async Task<IActionResult> Create(T item)
    {
        item.Id = 0; Prepare(item);
        db.Add(item); await db.SaveChangesAsync();
        return Ok(item);
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, T item)
    {
        var existing = await db.Set<T>().FindAsync(id);
        if (existing is null) return NotFound();
        item.Id = id; Prepare(item);
        db.Entry(existing).CurrentValues.SetValues(item);
        await db.SaveChangesAsync();
        return Ok(existing);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var existing = await db.Set<T>().FindAsync(id);
        if (existing is null) return NotFound();
        if (await CanDelete(existing) is { } reason) throw new DomainException(reason);
        db.Remove(existing); await db.SaveChangesAsync();
        return NoContent();
    }
}

[Route("api/admin/categories")]
public class AdminCategoriesController(AppDbContext db) : CrudController<Category>(db)
{
    private readonly AppDbContext _db = db;
    protected override void Prepare(Category c) { if (string.IsNullOrWhiteSpace(c.Slug)) c.Slug = Slug.Make(c.Name); else c.Slug = Slug.Make(c.Slug); }
    protected override async Task<string?> CanDelete(Category c) =>
        await _db.Products.AnyAsync(p => p.CategoryId == c.Id) ? "This category still has products. Move or delete them first (or just deactivate the category)." : null;
}

[Route("api/admin/banners")]
public class AdminBannersController(AppDbContext db) : CrudController<Banner>(db);

[Route("api/admin/home-sections")]
public class AdminHomeSectionsController(AppDbContext db) : CrudController<HomeSection>(db);
