## Project Summary
Node is a SaaS platform that monitors Reddit for user feedback about software products, clusters similar feedback using AI, assigns severity scores, and automatically generates pull requests to address issues. It bridges the gap between community feedback and code implementation through an automated pipeline.

## Tech Stack
- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Package Manager**: Bun
- **Styling**: Tailwind CSS with CSS Variables for theming
- **UI Components**: Custom shadcn/ui-style components with Radix UI primitives
- **Animation**: Framer Motion
- **Charts**: Recharts
- **Icons**: Lucide React

## Architecture
```
app/
├── (auth)/              # Auth route group (login, signup)
├── app/                 # Main app routes
│   ├── (dashboard)/     # Dashboard route group with shared layout
│   │   ├── dashboard/   # Main dashboard view
│   │   ├── clusters/    # Clusters list and detail views
│   │   ├── builds/      # Build queue and detail views
│   │   ├── integrations/# Integration management
│   │   └── settings/    # Project settings
│   └── onboarding/      # Onboarding flow
├── page.tsx             # Landing page
├── layout.tsx           # Root layout
└── globals.css          # Global styles with CSS variables

components/
└── ui/                  # Reusable UI components (button, card, input, etc.)

lib/
└── utils.ts             # Utility functions (cn for classnames)
```

## User Preferences
- Pure black background (#000000) for the entire app
- High contrast text (bright foreground colors) for readability

## Project Guidelines
- Pure black theme by default with orange/red accent colors
- Use Manrope font family
- Glass morphism effects for floating elements
- Severity colors: Critical (red), High (orange), Medium (yellow), Low (green)
- Type badges: Bug (red), Feature (blue), UX (purple)

## Common Patterns
- All dashboard pages use motion animations for staggered loading
- Cards use consistent rounded-xl corners with border styling
- Status indicators use colored dots with appropriate backgrounds
- Forms use Label + Input/Select pattern with proper spacing
