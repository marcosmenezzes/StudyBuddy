using Microsoft.AspNetCore.Identity;

namespace StudyBuddyHub.Infra.Data.Identity;

public class ApplicationUser : IdentityUser<Guid>
{
    public string FullName { get; set; } = string.Empty;
}
