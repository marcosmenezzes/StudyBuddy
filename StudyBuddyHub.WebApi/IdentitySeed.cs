using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using StudyBuddyHub.Infra.Data.Identity;

namespace StudyBuddyHub.WebApi;

public static class IdentitySeed
{
    private static readonly string[] Roles =
    [
        "Administrador",
        "Gerente",
        "Supervisor",
        "Vendedor"
    ];

    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();

        var configuration = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        foreach (var roleName in Roles)
        {
            if (await roleManager.RoleExistsAsync(roleName))
            {
                continue;
            }

            var role = new IdentityRole<Guid>
            {
                Id = Guid.NewGuid(),
                Name = roleName,
                NormalizedName = roleName.ToUpperInvariant()
            };

            var roleResult = await roleManager.CreateAsync(role);

            if (!roleResult.Succeeded)
            {
                throw new InvalidOperationException($"Could not create role '{roleName}': {string.Join(", ", roleResult.Errors.Select(x => x.Description))}");
            }
        }

        const string adminRole = "Administrador";
        var adminSection = configuration.GetSection("SeedAdmin");
        var adminEmail = adminSection["Email"] ?? "admin@studybuddyhub.local";
        var adminFullName = adminSection["FullName"] ?? "Administrador Padrao";
        var adminPassword = adminSection["Password"];

        if (string.IsNullOrWhiteSpace(adminPassword))
        {
            return;
        }

        var user = await userManager.FindByEmailAsync(adminEmail);

        if (user is null)
        {
            user = new ApplicationUser
            {
                Id = Guid.NewGuid(),
                UserName = adminEmail,
                Email = adminEmail,
                EmailConfirmed = true,
                FullName = adminFullName
            };

            var createResult = await userManager.CreateAsync(user, adminPassword);

            if (!createResult.Succeeded)
            {
                throw new InvalidOperationException($"Could not create seeded admin user: {string.Join(", ", createResult.Errors.Select(x => x.Description))}");
            }
        }

        if (!await userManager.IsInRoleAsync(user, adminRole))
        {
            var roleResult = await userManager.AddToRoleAsync(user, adminRole);

            if (!roleResult.Succeeded)
            {
                throw new InvalidOperationException($"Could not add seeded admin user to role '{adminRole}': {string.Join(", ", roleResult.Errors.Select(x => x.Description))}");
            }
        }
    }
}
