using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyBuddyHub.Domain.Entities;
using StudyBuddyHub.Infra.Data.Context;

namespace StudyBuddyHub.WebApi.Controllers;

[Authorize]
[ApiController]
[Route("api/events")]
public class EventsController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public EventsController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var eventsList = await _dbContext.Events
            .AsNoTracking()
            .Include(x => x.Subject)
            .OrderBy(x => x.StartsAt)
            .ToListAsync(cancellationToken);

        return Ok(eventsList);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var calendarEvent = await _dbContext.Events
            .AsNoTracking()
            .Include(x => x.Subject)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (calendarEvent is null)
        {
            return NotFound("Evento nao encontrado.");
        }

        return Ok(calendarEvent);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CalendarEvent calendarEvent, CancellationToken cancellationToken)
    {
        if (calendarEvent.SubjectId.HasValue &&
            !await _dbContext.Subjects.AnyAsync(x => x.Id == calendarEvent.SubjectId.Value, cancellationToken))
        {
            return BadRequest("Materia informada nao existe.");
        }

        calendarEvent.Title = calendarEvent.Title.Trim();
        calendarEvent.Description = calendarEvent.Description?.Trim();
        calendarEvent.Location = calendarEvent.Location?.Trim();
        calendarEvent.Color = string.IsNullOrWhiteSpace(calendarEvent.Color) ? "#3B82F6" : calendarEvent.Color.Trim();

        await _dbContext.Events.AddAsync(calendarEvent, cancellationToken);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = calendarEvent.Id }, calendarEvent);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] CalendarEvent calendarEvent, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Events.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Evento nao encontrado.");
        }

        existing.SubjectId = calendarEvent.SubjectId;
        existing.Title = calendarEvent.Title.Trim();
        existing.Description = calendarEvent.Description?.Trim();
        existing.StartsAt = calendarEvent.StartsAt;
        existing.EndsAt = calendarEvent.EndsAt;
        existing.Type = calendarEvent.Type;
        existing.Location = calendarEvent.Location?.Trim();
        existing.Color = string.IsNullOrWhiteSpace(calendarEvent.Color) ? "#3B82F6" : calendarEvent.Color.Trim();

        await _dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Events.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Evento nao encontrado.");
        }

        _dbContext.Events.Remove(existing);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return NoContent();
    }
}
