import React from 'react'
import BorderGlow from './BorderGlow'
import SEO from './SEO'
import ScrollReveal from './ScrollReveal'

export default function Services() {
  const servicesList = [
    {
      icon: 'bi-rocket-takeoff-fill',
      title: 'Freelance Web Development',
      description: 'Custom end-to-end web development for clients & businesses worldwide with Next.js, React, and modern UI.',
    },
    {
      icon: 'bi-window-stack',
      title: 'Website Development',
      description: 'Creating modern, responsive, and user-friendly websites with latest technologies and high performance.',
    },
    {
      icon: 'bi-robot',
      title: 'Custom AI Integration',
      description: 'Training and integrating custom AI assistants on your software and business data so users get instant, accurate answers inside your platform.',
    },
    {
      icon: 'bi-cpu-fill',
      title: 'Custom Software Development',
      description: 'Architecting tailored business software, admin dashboards, and scalable full-stack systems built around your exact workflow.',
    },
    {
      icon: 'bi-palette',
      title: 'Frontend Development',
      description: 'Crafting beautiful user interfaces with React, Next.js, TypeScript, Tailwind CSS, and modern design systems.',
    },
    {
      icon: 'bi-database-gear',
      title: 'Backend Development',
      description: 'Developing robust server-side applications, RESTful APIs, and database architecture with Node.js, Express, and MongoDB.',
    },
  ]

  return (
    <section id="services" className="py-4 position-relative">
      <SEO 
        title="Web Development Services | React, MERN & AI | Amit Chavda"
        description="Professional web development services in Ahmedabad by Amit Chavda. Custom MERN stack applications, Next.js frontend, Node.js backends, and AI application integration."
        keywords="Web Development Services Ahmedabad, Freelance Web Developer Ahmedabad, React Developer Ahmedabad, MERN Stack Developer Services"
        canonicalUrl="https://chavdaamit.in/services"
      />
      <div className="container py-2 max-w-4xl mx-auto">
        {/* Section Heading */}
        <ScrollReveal className="text-center mb-4">
          <h2 className="section-title">
            <i className="bi bi-gear-fill me-2 text-cyan"></i> Services
          </h2>
          <div className="section-title-underline"></div>
        </ScrollReveal>

        {/* 2x2 Sleek Services Grid */}
        <div className="row g-3">
          {servicesList.map((service, idx) => (
            <ScrollReveal key={idx} delay={idx * 0.06} className="col-md-6">
              <BorderGlow
                className="p-3 p-md-4 h-100 text-center d-flex flex-column align-items-center justify-content-center"
                borderRadius={16}
                edgeSensitivity={30}
                glowRadius={30}
                glowIntensity={1.1}
                colors={['#00d2ff', '#a855f7', '#38bdf8']}
              >
                {/* Icon right beside the centered title */}
                <div className="d-flex align-items-center justify-content-center gap-2 mb-2">
                  <div
                    className="bg-cyan bg-opacity-10 rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{ width: '38px', height: '38px' }}
                  >
                    <i className={`bi ${service.icon} text-cyan fs-5`}></i>
                  </div>
                  <h3 className="fs-5 fw-bold text-custom-heading mb-0 font-heading">
                    {service.title}
                  </h3>
                </div>

                {/* Centered Description */}
                <p className="text-custom-muted small lh-base mb-0 max-w-sm mx-auto">
                  {service.description}
                </p>
              </BorderGlow>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  )
}
