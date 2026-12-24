import { useNavigate } from "react-router-dom";
import TypewriterHeader from "./TypewriterHeader";
import MaskedTextReveal from "./motion/MaskedTextReveal";
import MagneticTilt from "./motion/MagneticTilt";
import StaggerContainer, { StaggerItem } from "./motion/StaggerContainer";
import { Card } from "./ui/card";

interface TeamProject {
  id: string;
  title: string;
  description: string;
  image: string;
  date: string;
  role?: string;
}

const TeamProjects = () => {
  const navigate = useNavigate();

  const projects: TeamProject[] = [
    {
      id: "uta-dbf-2026",
      title: "UTA Design-Build-Fly (2026)",
      description: "Developed a manufacturing proposal suggesting a design of a separate propulsion battery compartment for rapid battery integration to meet both flight safety and mission speed requirements.",
      image: "/dbf-thumbnail.jpg",
      date: "OCT 2025 - JAN 2026",
    },
    {
      id: "uta-aeromavs-irec-2026",
      title: "UTA AeroMavs IREC (2026)",
      role: "Project Manager/Manufacturing",
      description: "Why settle for the speed limit when you can ignore gravity entirely? The AeroMavs '26 is a fiberglass fever dream born from late-night layups, precision drilling, and a healthy disregard for the sound barrier. Meticulously crafted for that one glorious moment of vertical chaos.",
      image: "/irec-thumbnail.jpg",
      date: "SEP 2025 - MAY 2026",
    },
  ];

  const handleCardClick = (projectId: string) => {
    navigate(`/team-project/${projectId}`, { state: { from: "team-projects" } });
  };

  return (
    <section id="team-projects" className="py-12 sm:py-16 md:py-24 px-4 sm:px-6 bg-black/0">
      <div className="container mx-auto max-w-7xl">
        <div className="text-center mb-6 sm:mb-10 md:mb-16">
          <MaskedTextReveal>
            <TypewriterHeader 
              text="Team Projects" 
              className="mb-3 sm:mb-4 md:mb-6 !text-xl sm:!text-2xl md:!text-3xl lg:!text-4xl" 
            />
          </MaskedTextReveal>
          <p className="text-xs sm:text-sm md:text-base lg:text-lg xl:text-xl italic text-white px-2 sm:px-4 max-w-3xl mx-auto leading-relaxed">
            A showcase of team-based projects. Click on a project to view a detailed overview of the design process and its outcome.
          </p>
        </div>

        <StaggerContainer className="grid sm:grid-cols-2 gap-6 sm:gap-8">
          {projects.map((project) => (
            <StaggerItem key={project.id}>
              <MagneticTilt intensity={5}>
              <Card
                className="relative overflow-hidden cursor-pointer group bg-card/80 backdrop-blur border-white/5 transition-all duration-500 hover:border-white/20 hover:shadow-2xl"
                onClick={() => handleCardClick(project.id)}
              >
                {/* Glass morphic date badge - on top of card (sized to match other sections) */}
                <div className="absolute top-2 sm:top-4 left-2 sm:left-4 z-30 pointer-events-none">
                  <div className="px-2 sm:px-3 py-1 sm:py-1.5 bg-black/40 backdrop-blur-md rounded-full border border-white/10">
                    <span className="text-xs font-bold text-white uppercase tracking-wider drop-shadow-md">{project.date}</span>
                  </div>
                </div>

                {/* Hero Image */}
                <div className="relative h-48 sm:h-56 md:h-64 lg:h-72 overflow-hidden">
                  <img
                    src={project.image}
                    alt={project.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  {/* Gradient overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                </div>

                {/* Content Overlay - top padding keeps text clear of the date badge */}
                <div className="absolute bottom-0 left-0 right-0 pt-16 sm:pt-20 p-4 sm:p-6 md:p-8">
                  <h3 className="text-xl sm:text-2xl md:text-3xl font-bold text-white mb-2 sm:mb-3">
                    {project.title}
                  </h3>
                  {project.role && (
                    <p className="text-sm sm:text-base text-white/90 font-medium mb-2 sm:mb-3">
                      {project.role}
                    </p>
                  )}
                  <p className="text-sm sm:text-base text-white/80 leading-relaxed">
                    {project.description}
                  </p>
                </div>

                {/* Hover shine effect */}
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none">
                  <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
                </div>
              </Card>
              </MagneticTilt>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </div>
    </section>
  );
};

export default TeamProjects;
