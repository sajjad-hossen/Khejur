using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using ShopApi.Data;
using ShopApi.DTOs;
using ShopApi.Entities;
using ShopApi.Services;

namespace ShopApi.Controllers;

[ApiController, Route("api/account")]
public class AccountController(AppDbContext db, TokenService tokens, Mailer mailer) : ControllerBase
{
    [HttpPost("register"), EnableRateLimiting("auth")]
    public async Task<IActionResult> Register(RegisterRequest r)
    {
        var name = r.Name?.Trim() ?? ""; var phone = r.Phone?.Trim() ?? ""; var email = Normalize(r.Email);
        if (name.Length == 0) throw new DomainException("Name is required.");
        if (!Validation.BdPhone().IsMatch(phone)) throw new DomainException("Enter a valid phone number (01XXXXXXXXX).");
        if (!System.Net.Mail.MailAddress.TryCreate(email, out var a) || a.Address != email) throw new DomainException("Enter a valid email address.");
        CheckPassword(r.Password);
        if (await db.Customers.AnyAsync(c => c.Phone == phone || c.Email == email)) throw new DomainException("An account with this phone or email already exists.");
        var c = new Customer { Name = name, Phone = phone, Email = email, PasswordHash = BCrypt.Net.BCrypt.HashPassword(r.Password) };
        db.Customers.Add(c);
        await db.SaveChangesAsync();
        return Ok(Session(c));
    }

    [HttpPost("login"), EnableRateLimiting("auth")]
    public async Task<IActionResult> Login(CustomerLoginRequest r)
    {
        var id = Normalize(r.Identifier);
        var c = await db.Customers.FirstOrDefaultAsync(x => x.Phone == id || x.Email == id);
        if (c is null || !BCrypt.Net.BCrypt.Verify(r.Password ?? "", c.PasswordHash)) throw new DomainException("Wrong phone/email or password.");
        return Ok(Session(c));
    }

    [HttpPost("forgot-password"), EnableRateLimiting("auth")]
    public async Task<IActionResult> Forgot(ForgotPasswordRequest r)
    {
        var email = Normalize(r.Email);
        var c = await db.Customers.FirstOrDefaultAsync(x => x.Email == email);
        if (c is not null)
        {
            var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
            c.ResetTokenHash = Hash(token); c.ResetTokenExpires = DateTime.UtcNow.AddMinutes(30);
            await db.SaveChangesAsync();
            mailer.PasswordReset(c.Email, $"{mailer.FrontendUrl}/reset-password?token={token}");
        }
        // same answer either way, so nobody can probe which emails are registered
        return Ok(new { message = "If an account exists for that email, a reset link has been sent." });
    }

    [HttpPost("reset-password"), EnableRateLimiting("auth")]
    public async Task<IActionResult> Reset(ResetPasswordRequest r)
    {
        CheckPassword(r.Password);
        var hash = Hash(r.Token ?? "");
        var c = await db.Customers.FirstOrDefaultAsync(x => x.ResetTokenHash == hash && x.ResetTokenExpires > DateTime.UtcNow)
                ?? throw new DomainException("This reset link is invalid or has expired. Please request a new one.");
        c.PasswordHash = BCrypt.Net.BCrypt.HashPassword(r.Password);
        c.ResetTokenHash = null; c.ResetTokenExpires = null;
        await db.SaveChangesAsync();
        return Ok(Session(c));
    }

    [HttpGet("me"), Authorize(Roles = "Customer")]
    public async Task<IActionResult> Me()
    {
        var c = await tokens.CurrentCustomer(User, db);
        if (c is null) return Unauthorized();
        // only orders placed while signed in: phone numbers are not verified, so we never match on them
        var orders = await db.Orders.AsNoTracking().Include(o => o.Items).Include(o => o.Payments)
            .Where(o => o.CustomerId == c.Id).OrderByDescending(o => o.Id).Take(50).ToListAsync();
        return Ok(new { customer = new CustomerDto(c.Name, c.Phone, c.Email), orders = orders.Select(OrderDto.From) });
    }

    private object Session(Customer c) => new { token = tokens.CreateCustomer(c), customer = new CustomerDto(c.Name, c.Phone, c.Email) };
    private static string Normalize(string? s) => (s ?? "").Trim().ToLowerInvariant();
    private static string Hash(string s) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(s)));
    private static void CheckPassword(string? p) { if (p is null || p.Length < 8 || p.Length > 72) throw new DomainException("Password must be 8 to 72 characters."); }
}
