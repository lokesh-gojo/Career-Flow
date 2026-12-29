export interface GitHubVerificationResult {
  checked: boolean;
  exists: boolean | null;
  commit_sha?: string;
  default_branch?: string;
  language?: string | null;
  recent_commits_count?: number;
  has_readme?: boolean;
  single_commit_dump?: boolean;
  note: string;
}

export async function verifyGitHubRepository(
  repoUrl: string
): Promise<GitHubVerificationResult> {
  if (process.env.VITEST) {
    return {
      checked: false,
      exists: null,
      note: "Skipped remote GitHub lookup inside unit/API test environment.",
    };
  }

  let owner = "";
  let repo = "";
  try {
    const parsed = new URL(repoUrl.trim());
    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments.length < 2) {
      return {
        checked: false,
        exists: false,
        note: "Invalid GitHub owner/repository path.",
      };
    }
    owner = segments[0];
    repo = segments[1].replace(/\.git$/i, "");
  } catch {
    return {
      checked: false,
      exists: false,
      note: "Malformed GitHub repository URL.",
    };
  }

  try {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": "CareerFlow-AI-Verifier",
    };
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    const baseRepoUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const repoRes = await fetch(baseRepoUrl, {
      headers,
      signal: AbortSignal.timeout(4500),
    });

    if (repoRes.status === 404) {
      return {
        checked: true,
        exists: false,
        note: `GitHub API returned 404 for ${owner}/${repo} (repository not found or private).`,
      };
    }
    if (!repoRes.ok) {
      return {
        checked: true,
        exists: null,
        note: `GitHub API returned HTTP ${repoRes.status}; commit freeze deferred.`,
      };
    }

    const repoJson = (await repoRes.json()) as {
      default_branch?: string;
      language?: string | null;
    };
    const branch = repoJson.default_branch || "main";

    const [commitsRes, readmeRes] = await Promise.allSettled([
      fetch(
        `${baseRepoUrl}/commits?sha=${encodeURIComponent(branch)}&per_page=10`,
        { headers, signal: AbortSignal.timeout(4500) }
      ),
      fetch(`${baseRepoUrl}/readme`, {
        method: "HEAD",
        headers,
        signal: AbortSignal.timeout(3500),
      }),
    ]);

    let commitSha: string | undefined;
    let recentCommitsCount = 0;
    let singleCommitDump = false;

    if (commitsRes.status === "fulfilled" && commitsRes.value.ok) {
      const commitsJson = (await commitsRes.value.json()) as Array<{
        sha?: string;
      }>;
      if (Array.isArray(commitsJson) && commitsJson.length > 0) {
        recentCommitsCount = commitsJson.length;
        singleCommitDump = recentCommitsCount === 1;
        const headSha = commitsJson[0]?.sha;
        if (headSha && /^[a-f0-9]{40}$/i.test(headSha)) {
          commitSha = headSha;
        }
      }
    }

    const hasReadme =
      readmeRes.status === "fulfilled" ? readmeRes.value.ok : undefined;

    const details: string[] = [];
    if (commitSha) details.push(`frozen at commit ${commitSha.slice(0, 7)}`);
    if (recentCommitsCount > 0) {
      details.push(
        `${recentCommitsCount}${recentCommitsCount === 10 ? "+" : ""} recent commits`
      );
    }
    if (hasReadme !== undefined) {
      details.push(hasReadme ? "README present" : "no README");
    }

    return {
      checked: true,
      exists: true,
      commit_sha: commitSha,
      default_branch: branch,
      language: repoJson.language ?? null,
      recent_commits_count: recentCommitsCount || undefined,
      has_readme: hasReadme,
      single_commit_dump: singleCommitDump,
      note: `Verified public GitHub repo (${owner}/${repo}, branch ${branch}${
        details.length ? `: ${details.join(", ")}` : ""
      }).`,
    };
  } catch {
    return {
      checked: false,
      exists: null,
      note: "GitHub API unreachable (offline/timeout); format validated locally.",
    };
  }
}
