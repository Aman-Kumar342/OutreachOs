import {
  LayoutDashboard, Target, Users, GitBranch, Radar, Building2, Layers,
  FileText, Send, ShieldCheck, Gauge, Sparkles, Bot, Activity, Settings,
  PenLine, CalendarDays, Lightbulb, Youtube, Clapperboard, Image as ImageIcon,
  BarChart3, Video, Wand2, Film, Rocket, Megaphone, Filter, Command,
  Boxes, Award, Package, TrendingUp, Linkedin, AtSign, MessageCircle,
  Heart, ShieldBan, Workflow, Search,
  type LucideIcon
} from "lucide-react";

export type NavLink = { href: string; label: string; icon: LucideIcon };
export type NavGroup = { label: string; items: NavLink[] };

export type Product = {
  id: string;
  name: string;
  sub: string;
  icon: LucideIcon;
  /** route prefix that identifies this product ("/" = Outreach OS root) */
  prefix: string;
  /** landing route */
  home: string;
  /** brand mark color */
  color: string;
  nav: NavGroup[];
};

export const PRODUCTS: Product[] = [
  {
    id: "outreach",
    name: "Outreach OS",
    sub: "Revenue Intelligence",
    icon: Command,
    prefix: "/",
    home: "/",
    color: "var(--accent)",
    nav: [
      { label: "Main", items: [
        { href: "/", label: "Overview", icon: LayoutDashboard },
        { href: "/opportunities", label: "Opportunities", icon: Target },
        { href: "/leads", label: "Leads", icon: Users },
        { href: "/leads/qualified", label: "Qualified (A/B/C)", icon: Filter },
        { href: "/pipeline", label: "Pipeline", icon: GitBranch },
      ] },
      { label: "Intelligence", items: [
        { href: "/market", label: "Market Signals", icon: Radar },
        { href: "/competitors", label: "Competitors", icon: Building2 },
        { href: "/linkedin", label: "LinkedIn Intel", icon: Linkedin },
        { href: "/twitter", label: "X / Twitter Intel", icon: AtSign },
        { href: "/reddit", label: "Reddit Intel", icon: MessageCircle },
        { href: "/offers", label: "Offers", icon: Layers },
        { href: "/tiers", label: "Tiers", icon: Boxes },
        { href: "/report", label: "Weekly Report", icon: FileText },
      ] },
      { label: "Execution", items: [
        { href: "/outreach", label: "Outreach", icon: Send },
        { href: "/approvals", label: "Approvals", icon: ShieldCheck },
        { href: "/proof", label: "Proof Library", icon: Award },
      ] },
      { label: "Growth", items: [
        { href: "/stages", label: "Stages", icon: TrendingUp },
        { href: "/productization", label: "Productization", icon: Package },
        { href: "/capacity", label: "Capacity", icon: Gauge },
      ] },
      { label: "System", items: [
        { href: "/learning", label: "Learning", icon: Sparkles },
        { href: "/agents", label: "Agents", icon: Bot },
        { href: "/activity", label: "Activity", icon: Activity },
        { href: "/settings", label: "Settings", icon: Settings },
      ] },
    ],
  },
  {
    id: "content",
    name: "Content Studio",
    sub: "Multi-channel content engine",
    icon: PenLine,
    prefix: "/content",
    home: "/content",
    color: "var(--blue)",
    nav: [
      { label: "Studio", items: [
        { href: "/content", label: "Overview", icon: LayoutDashboard },
        { href: "/content/campaign", label: "ICP Campaign", icon: Heart },
        { href: "/content/calendar", label: "Calendar", icon: CalendarDays },
        { href: "/content/ideas", label: "Ideation", icon: Lightbulb },
        { href: "/content/inspo", label: "Inspo Posts", icon: Sparkles },
      ] },
    ],
  },
  {
    id: "mail",
    name: "Mail Studio",
    sub: "Inbox, sequences, mail ops — over Atlas",
    icon: Send,
    prefix: "/mail",
    home: "/mail",
    color: "var(--accent-strong)",
    nav: [
      { label: "Mail", items: [
        { href: "/mail", label: "Dashboard", icon: LayoutDashboard },
        { href: "/mail/campaigns", label: "Campaigns", icon: Megaphone },
        { href: "/mail/outbox", label: "Outbox / Review", icon: Send },
        { href: "/mail/mailboxes", label: "Mailboxes", icon: AtSign },
        { href: "/mail/guardrails", label: "Guardrails", icon: ShieldCheck },
        { href: "/mail/rules", label: "Auto-reply Rules", icon: Workflow },
        { href: "/mail/suppressions", label: "Suppressions", icon: ShieldBan },
      ] },
    ],
  },
  {
    id: "linkedin-studio",
    name: "LinkedIn Studio",
    sub: "Self-hosted LinkedIn outreach — over Atlas",
    icon: Linkedin,
    prefix: "/linkedin-studio",
    home: "/linkedin-studio",
    color: "#0a66c2",
    nav: [
      { label: "LinkedIn", items: [
        { href: "/linkedin-studio", label: "Dashboard", icon: LayoutDashboard },
        { href: "/linkedin-studio/discover", label: "Discover", icon: Search },
        { href: "/linkedin-studio/outreach", label: "Outreach", icon: Send },
        { href: "/linkedin-studio/accounts", label: "Accounts / Session", icon: AtSign },
        { href: "/linkedin-studio/guardrails", label: "Guardrails", icon: ShieldCheck },
      ] },
    ],
  },
  {
    id: "youtube",
    name: "YouTube Automation",
    sub: "Channel ops & growth",
    icon: Youtube,
    prefix: "/youtube",
    home: "/youtube",
    color: "var(--red)",
    nav: [
      { label: "Channel", items: [
        { href: "/youtube", label: "Overview", icon: LayoutDashboard },
        { href: "/youtube/videos", label: "Video Pipeline", icon: Clapperboard },
        { href: "/youtube/thumbnails", label: "Thumbnail Lab", icon: ImageIcon },
        { href: "/youtube/analytics", label: "Analytics", icon: BarChart3 },
      ] },
    ],
  },
  {
    id: "video",
    name: "Video Automation",
    sub: "AI render & creative direction",
    icon: Video,
    prefix: "/video",
    home: "/video",
    color: "var(--amber)",
    nav: [
      { label: "Production", items: [
        { href: "/video", label: "Overview", icon: LayoutDashboard },
        { href: "/video/pipeline", label: "Pipeline", icon: Film },
        { href: "/video/creative", label: "Creative Direction", icon: Wand2 },
      ] },
    ],
  },
  {
    id: "gtm",
    name: "GTM Command",
    sub: "Campaigns, funnel & launches",
    icon: Rocket,
    prefix: "/gtm",
    home: "/gtm",
    color: "var(--positive)",
    nav: [
      { label: "Go-to-market", items: [
        { href: "/gtm", label: "Overview", icon: LayoutDashboard },
        { href: "/gtm/campaigns", label: "Campaigns", icon: Megaphone },
        { href: "/gtm/funnel", label: "Funnel", icon: Filter },
      ] },
    ],
  },
];

export const ALL_LINKS: NavLink[] = PRODUCTS.flatMap((p) => p.nav.flatMap((g) => g.items));

/** Resolve the active product from the current pathname. */
export function productForPath(pathname: string): Product {
  // Match the most specific (longest) non-root prefix first.
  const match = PRODUCTS
    .filter((p) => p.prefix !== "/")
    .sort((a, b) => b.prefix.length - a.prefix.length)
    .find((p) => pathname === p.prefix || pathname.startsWith(p.prefix + "/"));
  return match ?? PRODUCTS[0];
}

export function titleForPath(pathname: string): string {
  const product = productForPath(pathname);
  const links = product.nav.flatMap((g) => g.items);
  const exact = links.find((l) => l.href === pathname);
  if (exact) return exact.label;
  const nested = links
    .filter((l) => l.href !== product.home)
    .sort((a, b) => b.href.length - a.href.length)
    .find((l) => pathname.startsWith(l.href));
  return nested?.label ?? links[0]?.label ?? "Overview";
}
