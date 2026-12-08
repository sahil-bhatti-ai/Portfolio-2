import data from '@/data/workbench.json';
import { repoShortName, workbenchSchema } from '@/lib/workbench';

// Validated at build time: a malformed data file fails the build instead of the page.
const bench = workbenchSchema.parse(data);

/** Selected repositories and recent public activity, from committed static JSON. */
export function Workbench() {
  const { user, selected, activity, updatedAt } = bench;
  return (
    <>
      <ol className="bench">
        {selected.map((item, i) => (
          <li key={item.url} className="bench-item">
            <span className="row-num" aria-hidden="true">
              {String(i + 1).padStart(2, '0')}
            </span>
            <div className="bench-main">
              <a href={item.url} className="bench-name" rel="noopener noreferrer">
                {repoShortName(item.name, user)}
                {item.kind === 'pr' && <> #{item.number}</>}
              </a>
              <p className="bench-desc">{item.kind === 'pr' ? item.title : item.description}</p>
            </div>
            <p className="bench-meta">
              {item.kind === 'repo' ? (
                <>
                  {item.language && <span>{item.language}</span>}
                  <span>
                    pushed <time dateTime={item.pushedAt}>{item.pushedAt}</time>
                  </span>
                </>
              ) : (
                <>
                  <span>
                    pull request · {item.state}
                    {item.milestone && <> · {item.milestone} milestone</>}
                  </span>
                  <span>
                    updated <time dateTime={item.updatedAt}>{item.updatedAt}</time>
                  </span>
                </>
              )}
            </p>
          </li>
        ))}
      </ol>

      {activity.length > 0 && (
        <>
          <h3 className="bench-sub">Recent activity</h3>
          <table className="ledger">
            <caption className="sr-only">Recent public GitHub activity, newest first</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Event</th>
                <th scope="col">Repository</th>
              </tr>
            </thead>
            <tbody>
              {activity.map((item) => (
                <tr key={`${item.date}-${item.repo}-${item.verb}`}>
                  <td>
                    <time dateTime={item.date}>{item.date}</time>
                  </td>
                  <td>{item.verb}</td>
                  <td>
                    <a href={item.url} rel="noopener noreferrer">
                      {repoShortName(item.repo, user)}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p className="bench-source">
        From the GitHub API by a daily scheduled job; last changed{' '}
        <time dateTime={updatedAt}>{updatedAt}</time>. All of it at{' '}
        <a href={`https://github.com/${user}`} rel="noopener noreferrer">
          github.com/{user}
        </a>
        .
      </p>
    </>
  );
}
