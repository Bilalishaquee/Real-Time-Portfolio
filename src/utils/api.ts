import axios from 'axios';
import { Project, GitHubProfile } from '../types';

const GITHUB_USERNAME = 'Bilalishaquee';
const GITHUB_API = 'https://api.github.com';
const API_BASE = import.meta.env.PROD ? 'https://real-time-portfolio-1.onrender.com' : 'http://localhost:3003';

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 8000,
});

// Profile details shown immediately on first paint (no network wait).
export const STATIC_PROFILE: GitHubProfile = {
  name: 'Muhammad Bilal Ishaque',
  bio: '🚀 Microsoft Certified AI Software Engineer (AZ-104, AZ-400) | AI & Full-Stack Developer | Azure DevOps | Automations • OpenAI • Python • React • CI/CD',
  avatar_url: 'https://avatars.githubusercontent.com/u/132065289?v=4',
  html_url: 'https://github.com/Bilalishaquee',
  public_repos: 35,
  followers: 1,
  following: 2,
  location: 'Riyadh, Saudi Arabia',
  company: 'Sovanza',
};

const CACHE_TTL_MS = 10 * 60 * 1000;

function readCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const { t, v } = JSON.parse(raw);
    return Date.now() - t < CACHE_TTL_MS ? (v as T) : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, v: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v }));
  } catch {
    /* storage unavailable */
  }
}

// Try GitHub directly first (fast CDN, no cold start); fall back to the Render backend.
async function withFallback<T>(key: string, direct: () => Promise<T>, backendPath: string): Promise<T> {
  const cached = readCache<T>(key);
  if (cached) return cached;
  let data: T;
  try {
    data = await direct();
  } catch {
    data = (await api.get(backendPath)).data;
  }
  writeCache(key, data);
  return data;
}

interface GitHubRepo {
  id: number;
  name: string;
  description: string | null;
  html_url: string;
  homepage: string | null;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  created_at: string;
  updated_at: string;
  topics?: string[];
  fork: boolean;
}

export const fetchProjects = (): Promise<Project[]> =>
  withFallback(
    'gh-projects',
    async () => {
      const { data } = await axios.get<GitHubRepo[]>(
        `${GITHUB_API}/users/${GITHUB_USERNAME}/repos?sort=updated&per_page=12`,
        { timeout: 5000 }
      );
      return data
        .filter((repo) => !repo.fork && repo.name !== GITHUB_USERNAME)
        .map((repo) => ({
          id: repo.id,
          name: repo.name,
          description: repo.description || 'No description available',
          html_url: repo.html_url,
          homepage: repo.homepage || undefined,
          stargazers_count: repo.stargazers_count,
          forks_count: repo.forks_count,
          language: repo.language || undefined,
          created_at: repo.created_at,
          updated_at: repo.updated_at,
          topics: repo.topics || [],
        }));
    },
    '/api/projects'
  );

export const fetchProfile = (): Promise<GitHubProfile> =>
  withFallback(
    'gh-profile',
    async () => {
      const { data } = await axios.get<GitHubProfile>(`${GITHUB_API}/users/${GITHUB_USERNAME}`, { timeout: 5000 });
      return data;
    },
    '/api/profile'
  );
