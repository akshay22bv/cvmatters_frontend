import { BlogChrome } from "@/components/BlogChrome";
import "../blog.css";
import "../template-gallery.css";

export default function TemplatesLayout({ children }: { children: React.ReactNode }) {
  return <BlogChrome>{children}</BlogChrome>;
}
