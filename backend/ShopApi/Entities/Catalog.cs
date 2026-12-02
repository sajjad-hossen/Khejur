using System.Text.Json.Serialization;

namespace ShopApi.Entities;

public interface IHasId { int Id { get; set; } }

public class Category : IHasId
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Slug { get; set; } = "";
    public string? Icon { get; set; }        // emoji or short text shown when no image
    public string? ImageUrl { get; set; }
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public bool ShowInNav { get; set; } = true;
    [JsonIgnore] public List<Product> Products { get; set; } = new();
}

public class Product : IHasId
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Slug { get; set; } = "";
    public string? Description { get; set; }
    public string? Origin { get; set; }      // origin / quality notes
    public string? ImageUrl { get; set; }
    public int CategoryId { get; set; }
    public Category? Category { get; set; }
    public bool IsFeatured { get; set; }     // "Top Selling" / featured
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<ProductVariant> Variants { get; set; } = new();
}

/// <summary>Any sellable unit: 250g, 1kg, Jar, Box, Piece, 500ml ...</summary>
public class ProductVariant : IHasId
{
    public int Id { get; set; }
    public int ProductId { get; set; }
    public string Label { get; set; } = "";
    public decimal Price { get; set; }
    public decimal? DiscountPrice { get; set; }
    public int StockQuantity { get; set; }
    public bool IsInStock { get; set; } = true; // manual switch; effective stock also needs quantity > 0
    public int SortOrder { get; set; }
    public decimal EffectivePrice => DiscountPrice is > 0 && DiscountPrice < Price ? DiscountPrice.Value : Price;
}

public class Banner : IHasId
{
    public int Id { get; set; }
    public string Title { get; set; } = "";
    public string? Subtitle { get; set; }
    public string? ImageUrl { get; set; }
    public string? ButtonText { get; set; }
    public string? LinkUrl { get; set; }
    public string? BgColor { get; set; }     // css color used when no image
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

/// <summary>Configurable homepage product rows. Type: Featured | Latest | Category</summary>
public class HomeSection : IHasId
{
    public int Id { get; set; }
    public string Title { get; set; } = "";
    public string Type { get; set; } = "Featured";
    public int? CategoryId { get; set; }
    public int ItemCount { get; set; } = 8;
    public int SortOrder { get; set; }
    public bool IsActive { get; set; } = true;
}
