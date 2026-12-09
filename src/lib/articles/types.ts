export interface Post {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  status: string;

  tags: string[];
  cover: string;
  date: string;
}
