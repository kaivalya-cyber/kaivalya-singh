import { notFound } from "next/navigation";
import { projects } from "@/content/projects";
import { ProjectPageContent } from "@/components/project-page-content";

interface ProjectPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return projects.filter((p) => p.flagship).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: ProjectPageProps) {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug && p.flagship);
  if (!project) return {};
  // Set the share tags per page, otherwise link previews fall back to the
  // site-wide tags from the root layout.
  const shareTitle = `${project.title} — Kaivalya Singh`;
  return {
    title: project.title,
    description: project.summary,
    openGraph: {
      title: shareTitle,
      description: project.summary,
      url: `/projects/${project.slug}`,
      siteName: "Kaivalya Singh",
      images: [
        {
          url: "/og.png",
          width: 1200,
          height: 630,
          alt: `Kaivalya Singh — ${project.title}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: shareTitle,
      description: project.summary,
      images: [
        {
          url: "/og.png",
          width: 1200,
          height: 630,
          alt: `Kaivalya Singh — ${project.title}`,
        },
      ],
    },
  };
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { slug } = await params;
  const project = projects.find((p) => p.slug === slug && p.flagship);

  if (!project) {
    notFound();
  }

  const flagshipProjects = projects.filter((p) => p.flagship);
  const currentIndex = flagshipProjects.findIndex((p) => p.slug === slug);
  const prevProject = currentIndex > 0 ? flagshipProjects[currentIndex - 1] : null;
  const nextProject =
    currentIndex < flagshipProjects.length - 1
      ? flagshipProjects[currentIndex + 1]
      : null;

  return (
    <ProjectPageContent
      project={project}
      prevProject={prevProject}
      nextProject={nextProject}
    />
  );
}
