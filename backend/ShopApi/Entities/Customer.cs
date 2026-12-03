namespace ShopApi.Entities;

public class Customer
{
    public int Id { get; set; }
    public string Name { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Email { get; set; } = "";          // stored lower-case; used for password reset
    public string PasswordHash { get; set; } = "";
    public string? ResetTokenHash { get; set; }      // SHA-256 of the emailed token
    public DateTime? ResetTokenExpires { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
