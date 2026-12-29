/**
 * 206 review round 2: the one rule for a pull request's number, used by the release note, the proposal page and the
 * project page. The number after /pull/ (GitHub), /pullrequest/ (Azure DevOps) or /merge_requests/ (GitLab), whatever
 * follows it; else (final pass) a last path segment that is only a number; else (review round 3) the link as given, with no # before it.
 */
export const prNumber = (pr: string) => {
  const n = pr.match(/\/(?:pull|pullrequest|merge_requests)\/(\d+)/)?.[1] ?? pr.match(/(?:^|\/)(\d+)\/?$/)?.[1];
  return n ? `#${n}` : pr;
};

export const prLabel = (pr: string | null) => (pr ? prNumber(pr) : "Not recorded");
