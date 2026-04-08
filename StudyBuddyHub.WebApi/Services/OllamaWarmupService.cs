using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;
using StudyBuddyHub.WebApi.Configuration;

namespace StudyBuddyHub.WebApi.Services;

public sealed class OllamaWarmupService : BackgroundService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly OllamaOptions _options;
    private readonly ILogger<OllamaWarmupService> _logger;

    public OllamaWarmupService(
        IHttpClientFactory httpClientFactory,
        IOptions<OllamaOptions> options,
        ILogger<OllamaWarmupService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _options = options.Value;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(2), stoppingToken);
            await WarmModelAsync(_options.FastModel, stoppingToken);
            if (!string.Equals(_options.QualityModel, _options.FastModel, StringComparison.OrdinalIgnoreCase))
            {
                await WarmModelAsync(_options.QualityModel, stoppingToken);
            }
        }
        catch (OperationCanceledException)
        {
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Warm-up do Ollama falhou.");
        }
    }

    private async Task WarmModelAsync(string model, CancellationToken stoppingToken)
    {
        var client = _httpClientFactory.CreateClient("summary-material-ollama");
        using var request = new HttpRequestMessage(HttpMethod.Post, "api/generate")
        {
            Content = new StringContent(
                JsonSerializer.Serialize(
                    new
                    {
                        model,
                        prompt = "Responda apenas com JSON valido: {\"warm\":true}",
                        stream = false,
                        format = "json",
                        keep_alive = _options.KeepAlive,
                        options = new
                        {
                            temperature = 0.0,
                            num_predict = 24
                        }
                    },
                    JsonOptions),
                Encoding.UTF8,
                "application/json")
        };

        using var response = await client.SendAsync(request, stoppingToken);
        if (response.IsSuccessStatusCode)
        {
            _logger.LogInformation("Warm-up do Ollama concluido com o modelo {Model}.", model);
            return;
        }

        var body = await response.Content.ReadAsStringAsync(stoppingToken);
        _logger.LogWarning("Warm-up do Ollama falhou para o modelo {Model} com status {StatusCode}: {Body}", model, response.StatusCode, body);
    }
}
