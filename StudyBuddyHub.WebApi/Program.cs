using System.Text.Json.Serialization;
using Microsoft.OpenApi;
using StudyBuddyHub.WebApi;

var builder = WebApplication.CreateBuilder(args);

builder.Services
    .AddCustomDbContext(builder.Configuration)
    .AddCustomIdentity(builder.Configuration)
    .RegisterCustomServices();

builder.Services
    .AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
        options.JsonSerializerOptions.WriteIndented = true;
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    var bearerScheme = new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Informe o token JWT no formato: Bearer {seu_token}"
    };

    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "StudyBuddyHub API",
        Version = "v1"
    });

    options.AddSecurityDefinition("Bearer", bearerScheme);
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy.AllowAnyOrigin();
        policy.AllowAnyMethod();
        policy.AllowAnyHeader();
    });
});

var app = builder.Build();

app.UseSwagger();
app.UseSwaggerUI(options =>
{
    options.SwaggerEndpoint("/swagger/v1/swagger.json", "StudyBuddyHub API v1");
    options.RoutePrefix = "swagger";
    options.DocumentTitle = "StudyBuddyHub API";
});

app.UseCors("Frontend");
app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

await app.MigrateDatabaseAsync();
await IdentitySeed.SeedAsync(app.Services);
await Seed.SeedAsync(app);

app.Run();
