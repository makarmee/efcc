# Software Requirements Specification (SRS)

## eFootball Card Creator (EFCC)

This document records the original v1.0 requirements. For the implemented v1.1 workflow and image formats, see the [editor interface](editor-ui.md) and [image editor](image-editor.md).

| Property | Value |
|---|---|
| Project Name | eFootball Card Creator |
| Abbreviation | EFCC |
| Version | 1.0 |
| Status | Initial Specification |
| Application Type | Client-side Web Application |
| Document | SRS.md |

## 1. Introduction

### 1.1 Purpose

This document defines the functional requirements, non-functional requirements, business rules, constraints, and acceptance criteria of the eFootball Card Creator (EFCC).

It serves as the primary reference for the design, development, testing, and maintenance of the application.

### 1.2 Project Overview

EFCC is a web-based card creation tool that allows users to design customized football player cards inspired by the visual style of eFootball.

Users can select predefined card templates, upload player images, customize player information, adjust image transformations, and export high-resolution cards in PNG format.

### 1.3 Project Objectives

- Provide an intuitive card creation experience.
- Reproduce the visual style of supported eFootball card types.
- Support multiple card templates and frame variations.
- Provide real-time card previews.
- Generate high-quality PNG images.
- Operate without user registration or a server-side database.
- Support desktop and mobile devices.

## 2. Project Scope

### 2.1 In Scope

- Card type selection
- Card series selection
- Template selection
- Frame selection
- Player information customization
- Multiple player image layers
- Image transformation
- Font size customization
- Club and national team selection
- Real-time preview
- Undo and Redo
- Automatic local saving
- PNG export
- Direct sharing
- Light and Dark themes
- Responsive user interface

### 2.2 Out of Scope

- User authentication
- Server-side database
- Cloud storage
- Multiple saved projects
- Online card galleries
- Automatic background removal
- AI-generated player images
- Custom club logo uploads
- Custom national flag uploads
- Independent booster customization
- Custom font uploads
- eFootball logo rendering
- Unsupported legacy card types

## 3. Technology Constraints

The existing project uses the following technologies:

| Technology | Purpose |
|---|---|
| Next.js | Application framework |
| React | User interface |
| TypeScript | Programming language |
| Tailwind CSS v4 | Styling |
| pnpm | Package management |
| Next.js App Router | Application structure |
| IndexedDB | Local project persistence |

Additional libraries shall be evaluated during the system architecture phase.

## 4. Card System

### 4.1 Supported Card Types

The application shall support the following card types:

| Card Type | Player Images | Date |
|---|---|---|
| Epic | One or more | No |
| Big Time | One or more | Required |
| Show Time | One | No |
| Highlight | One | No |

Trending, Legendary, and other legacy card types are excluded from the initial release.

### 4.2 Card Hierarchy

The card system shall follow this hierarchy:

Card Type → Series → Template → Frame

For example:

- Show Time
  - Show Time 25
    - Template 01
      - Frame 01
      - Frame 02
    - Template 02
  - Show Time 26
  - Show Time 27

The example hierarchy is illustrative. Actual series, templates, and frames shall depend on available graphical assets.

### 4.3 Templates

Each template shall define:

- Unique identifier
- Display name
- Associated card type
- Associated series
- Fixed background
- Compatible frames
- Card dimensions
- Text positions
- Font families
- Font colors
- Font weights
- Default font sizes
- Allowed font size ranges
- Text orientation
- Club logo or flag position
- Player image constraints
- Layer rendering configuration

### 4.4 Frames and Boosters

Each template may contain multiple compatible frames.

Frames may contain different booster configurations, including:

- No booster
- Single booster
- Double boosters
- Different booster colors
- Different booster designs

Boosters shall be embedded within frame assets.

Users shall not customize boosters independently.

Available booster configurations shall depend on compatible frame assets rather than hardcoded rules for individual card types.

### 4.5 Stars

Every card shall display exactly five stars.

The stars shall not be editable.

Depending on the available graphical assets, stars may be embedded within the frame or rendered as a fixed graphical layer.

### 4.6 eFootball Logo

The eFootball logo shall not be displayed on generated cards.

## 5. Functional Requirements

### 5.1 Card Configuration

| ID | Requirement |
|---|---|
| FR-001 | The system shall allow users to select a supported card type. |
| FR-002 | The system shall display available series for the selected card type. |
| FR-003 | The system shall display available templates for the selected series. |
| FR-004 | The system shall display compatible frames for the selected template. |
| FR-005 | The system shall update the card preview when the configuration changes. |

### 5.2 Player Information

| ID | Requirement |
|---|---|
| FR-006 | The system shall allow users to enter a player name. |
| FR-007 | The system shall allow users to set an overall rating. |
| FR-008 | The system shall allow users to select a player position. |
| FR-009 | The system shall allow users to select a club or national team. |
| FR-010 | The system shall allow users to select a date for Big Time cards. |
| FR-011 | The system shall format dates according to the specified card date format. |

### 5.3 Player Images

| ID | Requirement |
|---|---|
| FR-012 | The system shall allow users to upload transparent PNG images. |
| FR-013 | The system shall support multiple images for Epic and Big Time cards. |
| FR-014 | The system shall support one image for Show Time and Highlight cards. |
| FR-015 | The system shall allow users to add and remove supported image layers. |
| FR-016 | The system shall allow users to change the order of multiple image layers. |
| FR-017 | The system shall allow users to select and edit individual image layers. |

### 5.4 Image Transformation

Each player image shall support independent transformations.

| ID | Requirement |
|---|---|
| FR-018 | Horizontal movement |
| FR-019 | Vertical movement |
| FR-020 | Scaling |
| FR-021 | Rotation |
| FR-022 | Cropping |
| FR-023 | Horizontal flipping |
| FR-024 | Resetting image transformations |

Image transformations shall be reflected immediately in the card preview.

### 5.5 Typography

| ID | Requirement |
|---|---|
| FR-025 | The system shall allow users to change the player name font size. |
| FR-026 | The system shall allow users to change the overall rating font size. |
| FR-027 | The system shall allow users to change the position font size. |
| FR-028 | The system shall allow users to change the date font size when applicable. |
| FR-029 | The system shall provide controls for resetting font sizes. |
| FR-030 | The system shall enforce template-specific font size limits. |

The following properties shall remain controlled by the template:

- Font family
- Font color
- Font weight
- Text position
- Text orientation
- Text rotation

### 5.6 Club and National Team Selection

| ID | Requirement |
|---|---|
| FR-031 | The system shall provide a predefined collection of club logos. |
| FR-032 | The system shall provide a predefined collection of national flags. |
| FR-033 | The system shall provide searchable selection controls. |
| FR-034 | The system shall display the logo or flag beside its corresponding name. |
| FR-035 | The system shall allow only one club or national team selection per card. |
| FR-036 | The system shall use original club logos rather than unofficial in-game substitutes. |

Custom club logos and national flags shall not be supported.

### 5.7 Live Preview

| ID | Requirement |
|---|---|
| FR-037 | The system shall provide a real-time card preview. |
| FR-038 | The preview shall reflect changes to player information. |
| FR-039 | The preview shall reflect image transformations. |
| FR-040 | The preview shall reflect template and frame selections. |
| FR-041 | The preview shall preserve the card aspect ratio across screen sizes. |

### 5.8 History Management

| ID | Requirement |
|---|---|
| FR-042 | The system shall provide Undo functionality. |
| FR-043 | The system shall provide Redo functionality. |
| FR-044 | The system shall provide Reset All functionality. |
| FR-045 | The system shall request confirmation before resetting the entire editor. |
| FR-046 | The system shall support keyboard shortcuts for Undo and Redo. |

Keyboard shortcuts:

- Ctrl/Cmd + Z: Undo
- Ctrl/Cmd + Shift + Z: Redo

History shall be maintained during the current editing session.

A maximum history size of 50 changes is proposed.

### 5.9 Automatic Saving

| ID | Requirement |
|---|---|
| FR-047 | The system shall automatically save the current card project. |
| FR-048 | The system shall use IndexedDB for local project persistence. |
| FR-049 | The system shall restore the saved project after refreshing or reopening the application. |
| FR-050 | The system shall persist uploaded images and card configuration. |
| FR-051 | The system shall maintain only one active saved project. |

Saved project data shall include:

- Card type
- Series
- Template
- Frame
- Player information
- Uploaded player images
- Image transformations
- Image layer order
- Font sizes
- Selected club or national team

Undo and Redo history shall not be persisted across sessions.

### 5.10 Export and Sharing

| ID | Requirement |
|---|---|
| FR-052 | The system shall export cards in PNG format. |
| FR-053 | The system shall provide multiple export resolutions. |
| FR-054 | The system shall allow users to download generated cards. |
| FR-055 | The system shall support direct sharing when supported by the browser and operating system. |
| FR-056 | The system shall provide downloading as a fallback when direct sharing is unavailable. |
| FR-057 | The exported image shall preserve the card composition and aspect ratio. |

Proposed export resolutions:

| Quality | Scale | Resolution |
|---|---|---|
| Standard | 1x | 480 × 678 px |
| High | 2x | 960 × 1356 px |
| Ultra | 3x | 1440 × 2034 px |

The proposed default export quality is 2x.

Final base dimensions shall be confirmed after inspecting the graphical assets.

### 5.11 Theme Management

| ID | Requirement |
|---|---|
| FR-058 | The system shall support Light Mode. |
| FR-059 | The system shall support Dark Mode. |
| FR-060 | The system shall detect the operating system theme preference. |
| FR-061 | The system shall allow users to change the theme manually. |
| FR-062 | The system shall persist the selected theme preference. |

## 6. Input Validation

### 6.1 Validation Rules

| Input | Validation |
|---|---|
| Player Name | Maximum 30 characters |
| Overall Rating | Integer from 90 to 112 |
| Position | Predefined supported positions |
| Player Image Format | Transparent PNG |
| Maximum Image Size | 10 MB per image |
| Date | Valid calendar date |
| Club Logo | Predefined collection |
| National Flag | Predefined collection |
| Font Size | Template-defined range |

### 6.2 Supported Player Positions

| Category | Positions |
|---|---|
| Goalkeeper | GK |
| Defenders | CB, LB, RB |
| Midfielders | DMF, CMF, AMF, LMF, RMF |
| Forwards | CF, SS, LWF, RWF |

### 6.3 Date Format

Big Time cards shall display dates using the following format:

`dd MMM 'yy`

Examples:

- 23 Jun '26
- 14 Jul '18
- 18 Dec '22

Month abbreviations shall be displayed in English.

### 6.4 Validation Behavior

The system shall:

- Reject unsupported image formats.
- Reject images exceeding the maximum file size.
- Reject invalid or undecodable image files.
- Prevent invalid overall ratings.
- Prevent unsupported player positions.
- Prevent incompatible template and frame combinations.
- Display clear validation messages.
- Prevent export when required card information is invalid or missing.

## 7. Business Rules

| ID | Business Rule |
|---|---|
| BR-001 | Only supported card types shall be available. |
| BR-002 | Every template shall belong to a card series. |
| BR-003 | Every series shall belong to a card type. |
| BR-004 | Every template shall have a fixed background. |
| BR-005 | Users shall select only compatible frames. |
| BR-006 | Boosters shall be embedded within frame assets. |
| BR-007 | Every card shall display exactly five stars. |
| BR-008 | Cards shall not display the eFootball logo. |
| BR-009 | Show Time and Highlight cards shall support one player image. |
| BR-010 | Epic and Big Time cards shall support multiple player images. |
| BR-011 | Dates shall be required only for Big Time cards. |
| BR-012 | A card shall display either a club logo or a national flag, not both. |
| BR-013 | Custom club logos and national flags shall not be accepted. |
| BR-014 | Font properties other than font size shall be controlled by the template. |
| BR-015 | The card aspect ratio shall remain consistent during preview and export. |
| BR-016 | Overall ratings shall range from 90 to 112. |
| BR-017 | Only one active project shall be persisted locally. |
| BR-018 | Player images shall be supplied by the user. |

## 8. Non-Functional Requirements

### 8.1 Usability

- The interface shall be intuitive and easy to navigate.
- The application shall use a single-page editor.
- Related controls shall be logically grouped.
- Validation errors shall be understandable.
- Destructive actions shall require confirmation.
- Unnecessary animations and visual clutter shall be avoided.

### 8.2 Responsiveness

- The application shall support desktop and mobile devices.
- Editor controls shall adapt to available screen space.
- The card preview shall maintain its aspect ratio.
- Image editing controls shall support touch interaction.

### 8.3 Performance

- Card previews shall update without unnecessary delays.
- The application shall avoid unnecessary component re-rendering.
- Large graphical assets shall be loaded efficiently.
- Image transformations shall remain responsive.
- Export operations shall provide appropriate progress feedback when necessary.

Measurable performance targets shall be established during implementation and testing.

### 8.4 Privacy and Security

- Uploaded player images shall be processed locally.
- Card creation shall not require uploading images to a server.
- No user account shall be required.
- Uploaded files shall be validated before processing.
- Locally saved project data shall remain within browser storage unless explicitly shared or exported by the user.

### 8.5 Maintainability

- The codebase shall use TypeScript.
- Components shall be modular and reusable.
- Template definitions shall be separated from editor logic.
- Card-specific behavior shall be configuration-driven where practical.
- Adding new templates shall not require rewriting the core editor.
- Business rules shall be centralized where practical.

### 8.6 Compatibility

The application shall target modern versions of:

- Google Chrome
- Mozilla Firefox
- Microsoft Edge
- Safari

Browser-specific functionality shall provide appropriate fallbacks where possible.

### 8.7 Accessibility

- Interactive controls shall have accessible labels.
- Essential controls shall support keyboard navigation.
- Text shall maintain sufficient contrast.
- Controls shall provide visible focus indicators.
- Error messages shall not rely exclusively on color.

## 9. Asset Requirements

### 9.1 Required Assets

| Asset | Source |
|---|---|
| Card Backgrounds | Project owner |
| Card Frames | Project owner |
| Fonts | Project owner |
| Booster Graphics | Embedded within frames |
| Club Logos | External predefined collection |
| National Flags | External predefined collection |
| Player Images | End user |
| Five Stars | Fixed graphical element or frame asset |

### 9.2 Proposed External Asset Sources

- Football Logos: https://github.com/JoseArroyave/football-logos
- FootyLogos: https://www.footylogos.com/
- Flag Icons: https://github.com/lipis/flag-icons

These sources are candidates and require verification before integration.

Asset completeness, licensing, redistribution permissions, image quality, and naming consistency shall be reviewed.

### 9.3 Asset Management

Graphical assets shall preferably be stored locally within the application.

Assets shall use consistent identifiers and naming conventions.

Template definitions shall reference graphical assets through a structured configuration.

## 10. Card Rendering

The proposed rendering structure, from back to front, is:

1. Background
2. Player image layers
3. Frame and embedded boosters
4. Fixed five-star element, if not embedded
5. Club logo or national flag
6. Overall rating
7. Player position
8. Player name
9. Date, when applicable

The exact rendering order may vary according to template requirements.

The rendering system shall support horizontal and vertical text layouts.

The preview and export systems shall produce visually consistent compositions.

## 11. User Interface

### 11.1 Desktop Layout

The proposed desktop interface shall contain:

- Header
- Theme controls
- Undo and Redo controls
- Editor controls panel
- Live card preview
- Export controls

The editor controls panel shall be positioned on the left, with the card preview on the right.

### 11.2 Mobile Layout

The proposed mobile interface shall contain:

- Compact header
- Card preview
- Editor controls
- Export controls

The card preview shall appear above the editor controls.

### 11.3 Editor Sections

The editor shall contain the following logical sections:

- Card Configuration
- Player Information
- Club or National Team
- Player Images
- Image Transformations
- Typography
- Export Settings

The final layout and interaction patterns shall be established during the UI/UX design phase.

## 12. Primary User Workflow

1. Open the EFCC application.
2. Restore the previous project if one exists.
3. Select a card type.
4. Select a card series.
5. Select a template.
6. Select a compatible frame.
7. Enter player information.
8. Select a club or national team.
9. Upload one or more supported player images.
10. Adjust image transformations.
11. Customize font sizes.
12. Review the live card preview.
13. Select an export resolution.
14. Download or share the generated card.

The application shall automatically save project changes during the editing process.

## 13. Acceptance Criteria

| ID | Acceptance Criterion |
|---|---|
| AC-001 | Users can create cards using all four supported card types when their assets are available. |
| AC-002 | Only compatible frames are available for a selected template. |
| AC-003 | Overall ratings outside the range of 90–112 are rejected. |
| AC-004 | Unsupported image formats and images exceeding 10 MB are rejected. |
| AC-005 | Epic and Big Time cards support independently editable image layers. |
| AC-006 | Show Time and Highlight cards prevent adding additional player images. |
| AC-007 | All supported image transformations are reflected in the preview. |
| AC-008 | Each applicable text element supports independent font size adjustment. |
| AC-009 | Users can search and select predefined clubs and national teams. |
| AC-010 | Every card displays exactly five stars and no eFootball logo. |
| AC-011 | Big Time cards display dates using the specified format. |
| AC-012 | Undo and Redo restore valid previous and subsequent editor states. |
| AC-013 | Reset All requires user confirmation. |
| AC-014 | The latest saved project is restored after refreshing the page. |
| AC-015 | PNG export works at all supported resolutions. |
| AC-016 | Exported cards match the composition shown in the preview. |
| AC-017 | Sharing provides a download fallback when unavailable. |
| AC-018 | The editor remains usable on desktop and mobile devices. |
| AC-019 | Theme preferences are detected, editable, and persisted. |
| AC-020 | Card creation does not require authentication or a server-side database. |

## 14. Minimum Viable Product (MVP)

The proposed MVP shall include:

- All four supported card types
- At least one usable template per card type
- Compatible frame selection
- Player information editing
- Club and national team selection
- Single and multiple player image support
- Image transformations
- Font size customization
- Live preview
- Undo and Redo
- Reset All
- Automatic local saving
- PNG export at three resolutions
- Direct sharing with fallback
- Responsive interface
- Light and Dark themes

Additional templates and frame variations may be introduced incrementally without changing the core editor architecture.

## 15. Open Issues

The following items require further decisions or verification:

| ID | Issue |
|---|---|
| OI-001 | Confirm final base card dimensions. |
| OI-002 | Collect and inspect background and frame assets. |
| OI-003 | Identify required font families and font files. |
| OI-004 | Define template-specific font size ranges. |
| OI-005 | Define the maximum number of images for Epic and Big Time templates. |
| OI-006 | Verify club logo and national flag collection coverage. |
| OI-007 | Verify asset licensing and redistribution permissions. |
| OI-008 | Select the card rendering technology. |
| OI-009 | Select the application state management approach. |
| OI-010 | Select the PNG export implementation. |
| OI-011 | Finalize layer ordering and cropping behavior. |
| OI-012 | Establish measurable performance targets. |
| OI-013 | Finalize the UI/UX design. |
| OI-014 | Confirm history size, player name limit, and default export resolution. |
| OI-015 | Define how PNG transparency shall be validated. |
| OI-016 | Define how the editor handles incompatible settings when changing templates. |

## 16. Development Principles

- Follow the approved requirements.
- Implement features incrementally.
- Prefer configuration-driven architecture.
- Avoid unnecessary dependencies.
- Avoid premature optimization.
- Keep rendering logic separate from editor controls.
- Maintain consistent TypeScript types.
- Validate each feature before proceeding.
- Do not introduce features outside the approved scope without confirmation.
- Update this document whenever approved requirements change.

## 17. Document Status

This document represents the initial requirements baseline for EFCC.

Proposed implementation decisions and unresolved asset-related requirements shall be finalized during the system architecture and UI/UX design phases.

End of Document.
