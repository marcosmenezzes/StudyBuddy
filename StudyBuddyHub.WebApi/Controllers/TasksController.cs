using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyBuddyHub.Domain.Entities;
using StudyBuddyHub.Infra.Data.Context;

namespace StudyBuddyHub.WebApi.Controllers;

[Authorize]
[ApiController]
[Route("api/tasks")]
public class TasksController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public TasksController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var tasks = await _dbContext.Tasks
            .AsNoTracking()
            .Include(x => x.Subject)
            .OrderBy(x => x.Completed)
            .ThenBy(x => x.DueDate)
            .ToListAsync(cancellationToken);

        return Ok(tasks);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var task = await _dbContext.Tasks
            .AsNoTracking()
            .Include(x => x.Subject)
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (task is null)
        {
            return NotFound("Tarefa nao encontrada.");
        }

        return Ok(task);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] StudyTask task, CancellationToken cancellationToken)
    {
        if (!await _dbContext.Subjects.AnyAsync(x => x.Id == task.SubjectId, cancellationToken))
        {
            return BadRequest("Materia informada nao existe.");
        }

        task.Title = task.Title.Trim();
        task.Description = task.Description?.Trim();

        await _dbContext.Tasks.AddAsync(task, cancellationToken);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = task.Id }, task);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] StudyTask task, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Tasks.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Tarefa nao encontrada.");
        }

        if (!await _dbContext.Subjects.AnyAsync(x => x.Id == task.SubjectId, cancellationToken))
        {
            return BadRequest("Materia informada nao existe.");
        }

        existing.SubjectId = task.SubjectId;
        existing.Title = task.Title.Trim();
        existing.Description = task.Description?.Trim();
        existing.DueDate = task.DueDate;
        existing.Completed = task.Completed;
        existing.Type = task.Type;
        existing.Priority = task.Priority;

        await _dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpPatch("{id:guid}/toggle-complete")]
    public async Task<IActionResult> ToggleComplete(Guid id, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Tasks.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Tarefa nao encontrada.");
        }

        existing.Completed = !existing.Completed;
        await _dbContext.SaveChangesAsync(cancellationToken);

        return Ok(existing);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Tasks.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Tarefa nao encontrada.");
        }

        _dbContext.Tasks.Remove(existing);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return NoContent();
    }
}
