import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID!;
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET!;

// GET /api/github/callback - Handle GitHub OAuth callback
export async function GET(request: NextRequest) {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const error = searchParams.get('error');

    // Handle error from GitHub
    if (error) {
        console.error('[GitHub Callback] OAuth error:', error);
        return NextResponse.redirect(`${origin}/app/integrations?error=github_${error}`);
    }

    if (!code || !state) {
        return NextResponse.redirect(`${origin}/app/integrations?error=missing_params`);
    }

    try {
        // Decode state to get user ID
        const stateData = JSON.parse(Buffer.from(state, 'base64').toString());
        const userId = stateData.userId;

        if (!userId) {
            return NextResponse.redirect(`${origin}/app/integrations?error=invalid_state`);
        }

        // Exchange code for access token
        const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                client_id: GITHUB_CLIENT_ID,
                client_secret: GITHUB_CLIENT_SECRET,
                code,
            }),
        });

        const tokenData = await tokenResponse.json();

        if (tokenData.error) {
            console.error('[GitHub Callback] Token error:', tokenData.error);
            return NextResponse.redirect(`${origin}/app/integrations?error=token_${tokenData.error}`);
        }

        const accessToken = tokenData.access_token;

        // Get GitHub user info
        const userResponse = await fetch('https://api.github.com/user', {
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Accept': 'application/vnd.github.v3+json',
            },
        });

        const githubUser = await userResponse.json();

        // Store token and username in profiles table using UPSERT
        const supabase = createAdminClient();

        const { error: upsertError } = await supabase
            .from('profiles')
            .upsert({
                id: userId,
                github_username: githubUser.login,
                github_access_token: accessToken,
                updated_at: new Date().toISOString(),
            }, {
                onConflict: 'id',
            });

        if (upsertError) {
            console.error('[GitHub Callback] Profile upsert error:', upsertError);
            return NextResponse.redirect(`${origin}/app/integrations?error=update_failed`);
        }

        console.log(`[GitHub Callback] Connected GitHub user: ${githubUser.login}`);

        // Redirect to integrations page with success
        return NextResponse.redirect(`${origin}/app/integrations?github=connected`);

    } catch (err) {
        console.error('[GitHub Callback] Error:', err);
        return NextResponse.redirect(`${origin}/app/integrations?error=callback_failed`);
    }
}
