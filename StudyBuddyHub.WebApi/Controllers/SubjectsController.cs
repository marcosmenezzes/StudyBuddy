using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using StudyBuddyHub.Domain.Entities;
using StudyBuddyHub.Infra.Data.Context;

namespace StudyBuddyHub.WebApi.Controllers;

[Authorize]
[ApiController]
[Route("api/subjects")]
public class SubjectsController : ControllerBase
{
    private readonly AppDbContext _dbContext;

    public SubjectsController(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var subjects = await _dbContext.Subjects
            .AsNoTracking()
            .OrderByDescending(x => x.Period)
            .ThenBy(x => x.Name)
            .ToListAsync(cancellationToken);

        return Ok(subjects);
    }

    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var subject = await _dbContext.Subjects
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (subject is null)
        {
            return NotFound("Materia nao encontrada.");
        }

        return Ok(subject);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] Subject subject, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(subject.Name))
        {
            return BadRequest("Nome da materia e obrigatorio.");
        }

        subject.Name = subject.Name.Trim();
        subject.Color = NormalizeColor(subject.Color);

        await _dbContext.Subjects.AddAsync(subject, cancellationToken);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return CreatedAtAction(nameof(GetById), new { id = subject.Id }, subject);
    }

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Update(Guid id, [FromBody] Subject subject, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Subjects.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Materia nao encontrada.");
        }

        existing.Name = subject.Name.Trim();
        existing.Period = subject.Period;
        existing.Color = NormalizeColor(subject.Color);
        existing.Professor = subject.Professor?.Trim();
        existing.Description = subject.Description?.Trim();

        await _dbContext.SaveChangesAsync(cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        var existing = await _dbContext.Subjects.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);

        if (existing is null)
        {
            return NotFound("Materia nao encontrada.");
        }

        _dbContext.Subjects.Remove(existing);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return NoContent();
    }

    private static string NormalizeColor(string? color)
    {
        return string.IsNullOrWhiteSpace(color) ? "#2DD4BF" : color.Trim();
    }
}
