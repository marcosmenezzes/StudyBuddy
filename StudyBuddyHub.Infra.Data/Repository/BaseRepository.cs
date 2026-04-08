using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using StudyBuddyHub.Domain.Entities;
using StudyBuddyHub.Domain.Interfaces;
using StudyBuddyHub.Infra.Data.Context;

namespace StudyBuddyHub.Infra.Data.Repository;

public class BaseRepository<TEntity> : IBaseRepository<TEntity> where TEntity : BaseEntity
{
    protected readonly AppDbContext Context;
    protected readonly DbSet<TEntity> DbSet;

    public BaseRepository(AppDbContext context)
    {
        Context = context;
        DbSet = context.Set<TEntity>();
    }

    public IQueryable<TEntity> SelectContext()
    {
        return Context.Set<TEntity>();
    }

    public IQueryable<TEntity> SelectByCondition(Expression<Func<TEntity, bool>> expression)
    {
        return Context.Set<TEntity>().Where(expression).AsNoTracking();
    }

    public async Task<IList<TEntity>> SelectAsync(params Expression<Func<TEntity, object>>[] includes)
    {
        var query = Context.Set<TEntity>().AsNoTracking();

        foreach (var include in includes)
        {
            query = query.Include(include);
        }

        return await query.ToListAsync();
    }

    public async Task<TEntity?> SelectAsync(Guid id)
    {
        return await Context.Set<TEntity>().FindAsync(id);
    }

    public async Task SaveAsync(TEntity obj)
    {
        if (obj.Id == Guid.Empty)
        {
            await InsertAsync(obj);
            return;
        }

        await UpdateAsync(obj);
    }

    public async Task InsertAsync(TEntity obj)
    {
        await Context.Set<TEntity>().AddAsync(obj);
        await Context.SaveChangesAsync();
    }

    public async Task InsertRangeAsync(IList<TEntity> obj)
    {
        await Context.Set<TEntity>().AddRangeAsync(obj);
        await Context.SaveChangesAsync();
    }

    public async Task UpdateAsync(TEntity obj)
    {
        Context.Entry(obj).State = EntityState.Modified;
        await Context.SaveChangesAsync();
    }

    public async Task UpdateRangeAsync(IList<TEntity> obj)
    {
        Context.Set<TEntity>().UpdateRange(obj);
        await Context.SaveChangesAsync();
    }

    public async Task DeleteAsync(Guid id)
    {
        var entity = await SelectAsync(id);

        if (entity is null)
        {
            return;
        }

        Context.Set<TEntity>().Remove(entity);
        await Context.SaveChangesAsync();
    }

    public async Task DeleteRangeAsync(IList<TEntity> obj)
    {
        Context.Set<TEntity>().RemoveRange(obj);
        await Context.SaveChangesAsync();
    }

    public async Task DisposeAsync()
    {
        await Context.DisposeAsync();
        GC.SuppressFinalize(this);
    }
}
