import type { Metadata } from "next";
import Link from "next/link";
import { CourseShowcaseCard } from "@/components/home/CourseShowcaseCard";
import { ButtonLink, CourseSearch, EmptyState } from "@/components/kit";
import type { CourseShowcaseItem } from "@/lib/home";
import { logger } from "@/lib/logger";
import { getCourseShowcase } from "@/server/services/landing-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Courses",
  description:
    "Every course taught by verified tutors on itakitaa. Choose a course to see its tutors and their open times.",
};

export default async function CoursesPage() {
  let courses: CourseShowcaseItem[] = [];
  let failed = false;
  try {
    courses = await getCourseShowcase(500);
  } catch (error) {
    logger.error("Could not load courses", error);
    failed = true;
  }

  return (
    <div>
      <section className="ruled border-b border-rule">
        <div className="container-page pb-10 pt-8 sm:pb-14 sm:pt-14">
          <p className="font-semibold text-ballpoint">Courses</p>
          <h1 className="mt-2 text-display font-bold">All courses</h1>
          <p className="mt-3 max-w-xl text-muted">
            Every course currently taught on itakitaa. Choose one to see its
            tutors, their rates and open times.
          </p>
          <CourseSearch className="mt-6 max-w-xl" inputId="course-page-search" />
          <p className="mt-4 text-small text-muted">
            Or browse{" "}
            <Link href="/subjects" className="font-semibold text-ballpoint underline-offset-2 hover:underline">
              by subject
            </Link>{" "}
            and{" "}
            <Link href="/universities" className="font-semibold text-ballpoint underline-offset-2 hover:underline">
              by university
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="container-page py-10" aria-label="Course list">
        {courses.length > 0 ? (
          <>
            <p className="text-small text-muted">
              {courses.length === 1 ? "1 course" : `${courses.length} courses`}
            </p>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {courses.map((course, i) => (
                <li key={course.label}>
                  <CourseShowcaseCard course={course} index={i} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <EmptyState
            title={failed ? "Courses couldn't be loaded" : "No courses yet"}
            action={
              <ButtonLink href="/register?role=tutor" variant="secondary">
                Apply to tutor
              </ButtonLink>
            }
          >
            {failed
              ? "Please refresh the page in a moment."
              : "Courses appear here as soon as our first tutors are approved."}
          </EmptyState>
        )}
      </section>
    </div>
  );
}
