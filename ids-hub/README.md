# IDS Hub

IDS Hub is the internal workspace for Industrial Development Solutions. The current scope is employee sign-in, admin-managed account creation, and a first-use guide in French.

## Hosted setup

Deploy the TanStack Start app from the `ids-hub` project directory on an HTTPS host that runs its server entry, with private runtime environment variables. A static hosting target cannot run the sign-in endpoint.

1. Use a dedicated Supabase project for IDS Hub. In Authentication, enable email and password, disable public and anonymous sign-up, and set the minimum password length to at least 12 characters.
2. In Supabase Authentication → Users, create and confirm the first administrator account with the administrator’s work email and a strong password. Copy that user’s UUID.
3. Configure these variables in the app host’s runtime environment and deploy the latest app.

| Variable | Value |
| --- | --- |
| `IDS_SUPABASE_URL` | Supabase project HTTPS URL |
| `IDS_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable API key (`sb_publishable_…`) |
| `IDS_SUPABASE_SECRET_KEY` | Supabase server secret API key (`sb_secret_…`) |
| `IDS_ADMIN_USER_ID` | Exact Supabase UUID of the authorized administrator |

Keep runtime values out of GitHub and client-prefixed environment variables. Use a separate project and administrator for test deployments. The sign-in cookie requires HTTPS and expires within one hour.

## First access

1. Sign in as the administrator and finish the welcome guide.
2. Select **Créer un compte salarié** and enter the employee's name, work email, initial password, and guide. Add a personal welcome message if needed.
3. Share the credentials privately. The employee signs in on the same site and sees their personalized guide. After the last step, completion is saved to their account so it persists across devices. They can reopen the guide from their signed-in home.
4. The administrator can disable accounts or reset passwords from Supabase Authentication → Users when needed.

## Checks

Run `npm test` and `npm run build` from `ids-hub`. In a connected test deployment, verify first-time sign-in, onboarding completion across browser sessions, private employee creation, rejected public and employee provisioning attempts, and sign-out.

## Team workspace

Apply the team migration from `supabase/migrations` to the environment's Supabase project before building the branch. Bootstrap teams and their lead memberships in Supabase using the lead's Auth user UUID. Account creation can attach an employee to a team led by the administrator. Existing Auth accounts can be attached by adding a membership for their UUID.

A lead creates and follows team tasks. The assignee updates their own status. A lead can explicitly share a task with one other member when creating it. Sharing grants read-only access. Postgres policies enforce team membership and per-task visibility, and authenticated clients can update only the status column.

The designated app administrator can open **Gérer les salariés** to edit a managed employee’s display name, onboarding guide, welcome note, and team memberships. A removed membership is kept inactive so historical task assignments remain intact, while database policies revoke access to that team's tasks and exclude inactive members from new assignments.

## Marketing & Digitalisation workspace

Apply the Marketing & Digitalisation migration in `supabase/migrations` after the team and employee-admin migrations. The shared workspace uses the active memberships of the team with slug `digital-communication`. Personal tasks and activity records are visible only to their owner. Group deadlines drive the editorial calendar from the same shared project, campaign and content records.

Active members can propose ideas and create projects. Leads can create campaigns and review submitted content. A member can submit their draft copy or a link, revise it after feedback, and mark approved content as published once published externally. Review transitions and feedback are recorded together. Media libraries and publishing integrations are outside this release.

## Overview, IT requests, and private review files

The overview uses live personal task counts, shared review statuses, IT requests and deadlines. IT requests are visible to their author and to the IT operator. Provision the operator by adding their Auth UUID to `public.ids_it_operators`.

Content attachments use the private `ids-content-private` Supabase Storage bucket. The app signs a direct upload for one reserved attachment, verifies its Storage size and MIME type before linking it to the content, and issues short-lived preview or download URLs only to users with current access. Supported files are JPEG, PNG, WebP, PDF and MP4, up to 6 MiB per file and 10 files per content item. Larger assets can use the existing draft-link field.
