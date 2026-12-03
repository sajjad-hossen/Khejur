using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.IdentityModel.Tokens;
using ShopApi.Data;
using ShopApi.Entities;

namespace ShopApi.Services;

public class TokenService(IConfiguration cfg)
{
    public string Create(string username) => Write([new Claim(ClaimTypes.Name, username), new Claim(ClaimTypes.Role, "Admin")], TimeSpan.FromHours(12));

    public string Write(Claim[] claims, TimeSpan lifetime)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(cfg["Jwt:Key"]!));
        var token = new JwtSecurityToken(
            issuer: cfg["Jwt:Issuer"], audience: cfg["Jwt:Issuer"], claims: claims,
            expires: DateTime.UtcNow.Add(lifetime),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

public static class CustomerTokens
{
    // the stamp changes with the password, so a reset signs out older sessions
    private static string Stamp(Customer c) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(c.PasswordHash)))[..16];

    public static string CreateCustomer(this TokenService tokens, Customer c) =>
        tokens.Write([new Claim(ClaimTypes.NameIdentifier, c.Id.ToString()), new Claim("stamp", Stamp(c)), new Claim(ClaimTypes.Role, "Customer")], TimeSpan.FromDays(30));

    public static async Task<Customer?> CurrentCustomer(this TokenService _, ClaimsPrincipal user, AppDbContext db)
    {
        if (!user.IsInRole("Customer") || !int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var id)) return null;
        var c = await db.Customers.FindAsync(id);
        return c is not null && user.FindFirstValue("stamp") == Stamp(c) ? c : null;
    }
}

public static class Slug
{
    /// <summary>Latin names become "ajwa-dates"; Bangla-only names fall back to a short random id.</summary>
    public static string Make(string name)
    {
        var s = Regex.Replace(name.ToLowerInvariant(), @"[^a-z0-9]+", "-").Trim('-');
        return s.Length > 0 ? s : "item-" + Guid.NewGuid().ToString("N")[..6];
    }
}
