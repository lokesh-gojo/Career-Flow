export interface GitHubVerificationResult {
  checked: boolean;
  exists: boolean | null;
  commit_sha?: string;
  default_branch?: string;
  language?: string | null;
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

    const repoRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      { headers, signal: AbortSignal.timeout(4500) }
    );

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

    const commitRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(branch)}`,
      { headers, signal: AbortSignal.timeout(4500) }
    );

    let commitSha: string | undefined;
    if (commitRes.ok) {
      const commitJson = (await commitRes.json()) as { sha?: string };
      if (commitJson.sha && /^[a-f0-9]{40}$/i.test(commitJson.sha)) {
        commitSha = commitJson.sha;
      }
    }

    return {
      checked: true,
      exists: true,
      commit_sha: commitSha,
      default_branch: branch,
      language: repoJson.language ?? null,
      note: commitSha
        ? `Verified public GitHub repo (${owner}/${repo}) frozen at commit ${commitSha.slice(0, 7)}.`
        : `Verified public GitHub repo (${owner}/${repo}) on branch ${branch}.`,
    };
  } catch {
    return {
      checked: false,
      exists: null,
      note: "GitHub API unreachable (offline/timeout); format validated locally.",
    };
  }
}
