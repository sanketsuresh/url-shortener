export interface User {
  id: string;
  name: string;
  email: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface UrlRecord {
  _id: string;
  originalUrl: string;
  shortCode: string;
  shortUrl: string;
  title: string;
  isCustom: boolean;
  expiresAt: string | null;
  isExpired?: boolean;
  totalClicks: number;
  qrCode: string;
  createdAt: string;
}

export interface UrlSummary {
  totalLinks: number;
  activeLinks: number;
  expiredLinks: number;
  totalClicks: number;
  clicksToday: number;
  topLink: {
    id: string;
    originalUrl: string;
    shortCode: string;
    shortUrl: string;
    totalClicks: number;
    title: string;
  } | null;
}

export interface DailyClick {
  date: string;
  clicks: number;
}

export interface Analytics {
  totalClicks: number;
  mobileClicks: number;
  desktopClicks: number;
  tabletClicks: number;
  clicksToday: number;
  clicksYesterday: number;
  dailyClicks: DailyClick[];
  topBrowsers: Array<{ browser: string; clicks: number }>;
  topReferrers: Array<{ referrer: string; clicks: number }>;
}
