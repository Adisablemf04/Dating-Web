// Retrieve HTML elements by ID
const $ = id => document.getElementById(id);

// Current application state
let username = "";
let registering = false;

// Display feedback messages
function message(text, type = "success") {
    const status = $("status");

    status.textContent = text;
    status.dataset.type = text.startsWith("Loading")
        ? "loading"
        : type;
}

// Communicate with the Express backend
async function api(path, method = "GET", body) {
    const options = { method };

    // Handle file uploads
    if (body instanceof FormData) {
        options.body = body;
    } else if (body) {

        // Handle JSON requests
        options.headers = {
            "Content-Type": "application/json"
        };

        options.body = JSON.stringify(body);
    }

    const response = await fetch(
        "/M01037494/" + path,
        options
    );

    // Handle expired sessions
    if (response.status === 401 && username) {
        signedOut();
    }

    const data = await response.json();

    if (!response.ok) {
        throw Error(data.message || "Request failed.");
    }

    return data;
}

// Handle loading, errors and duplicate submissions
async function run(action) {
    const buttons = document.querySelectorAll("button");

    buttons.forEach(button => {
        button.disabled = true;
    });

    message("Loading…");

    try {
        const result = await action();

        message(result || "");

    } catch (error) {
        message(error.message, "error");

    } finally {
        buttons.forEach(button => {
            button.disabled = false;
        });
    }
}

// Handle form submissions
function submit(id, action) {
    $(id).onsubmit = event => {
        event.preventDefault();

        if (!$(id).querySelector("button").disabled) {
            run(() => action(new FormData($(id))));
        }
    };
}

// Create an HTML element safely
function add(parent, tag, text = "") {
    const element = document.createElement(tag);

    element.textContent = text;

    parent.append(element);

    return element;
}

// Display an uploaded photograph
function photo(parent, url, alt) {
    if (!url?.startsWith("/M01037494/images/")) {
        return;
    }

    const image = add(parent, "img");

    image.src = url;
    image.alt = alt;
    image.loading = "lazy";
}

// Switch between login and registration
function authMode(create) {
    registering = create;

    $("mail").hidden = !create;

    const fields = $("auth").elements;

    fields.email.required = create;
    fields.email.disabled = !create;

    fields.password.autocomplete =
        create ? "new-password" : "current-password";

    $("title").textContent =
        create ? "Join Pomatch" : "Welcome back";

    $("submit").textContent =
        create ? "Register" : "Log in";

    $("switch").textContent =
        create ? "Back to login" : "Create an account";
}

// Display the logged-out interface
function signedOut() {
    username = "";

    $("home").hidden = true;
    $("account").hidden = true;
    $("welcome").hidden = false;

    // Clear form information
    document.querySelectorAll("form").forEach(form => {
        form.reset();
    });

    // Clear previous user information
    for (const id of [
        "timeline",
        "results",
        "portrait",
        "line",
        "ideas",
        "me"
    ]) {
        $(id).replaceChildren();
    }

    authMode(false);
}

// Login and registration switch button
$("switch").onclick = () => {
    authMode(!registering);
    message("");
};

// Register or log in a user
submit("auth", async form => {
    const data = await api(
        registering ? "users" : "login",
        "POST",
        Object.fromEntries(form)
    );

    $("auth").elements.password.value = "";

    // Return to login after successful registration
    if (registering) {
        authMode(false);

        return "Registration successful. Log in to continue.";
    }

    // Display logged-in interface
    await signedIn(data.username);

    return data.message;
});

// Log out the current user
$("logout").onclick = () => run(async () => {
    const data = await api("login", "DELETE");

    signedOut();

    return data.message;
});

// Display profile information
function profileDetails(parent, user) {
    const details = add(parent, "div");
    details.className = "profile-details";

    if (user.displayName) {
        add(details, "strong", user.displayName);
    }

    add(details, "span", "@" + user.username)
        .className = "handle";

    const information = [
        user.age ? user.age + " years old" : "",
        user.location
    ].filter(Boolean);

    if (information.length) {
        add(details, "small", information.join(" | "));
    }

    if (user.bio) {
        add(details, "p", user.bio);
    }

    if (Array.isArray(user.interests) && user.interests.length) {
        const tags = add(details, "div");
        tags.className = "interests";

        for (const interest of user.interests) {
            add(tags, "span", interest);
        }
    }
}

// Display Moments
function moments(box, rows) {
    box.replaceChildren();

    // Handle empty results
    if (!rows.length) {
        add(
            box,
            "p",
            box === $("timeline")
                ? "Follow someone in Discover to see their Moments here."
                : "No matching Moments."
        );
    }

    // Generate a card for each Moment
    for (const row of rows) {
        const card = add(box, "article");

        const author = add(card, "div");
        author.className = "moment-author";

        photo(author, row.profileImage, row.username);

        const details = add(author, "div");

        add(details, "strong", "@" + row.username);

        add(
            details,
            "small",
            new Date(row.createdAt).toLocaleString("en-GB")
        );

        add(card, "p", row.content);

        photo(
            card,
            row.imageUrl,
            "Photo shared by " + row.username
        );
    }
}

// Change the visible section without reloading the page
async function page(id) {

    // Display the selected section
    document.querySelectorAll(".column > section")
        .forEach(section => {
            section.hidden = section.id !== id;
        });

    // Highlight the selected navigation button
    document.querySelectorAll("nav button")
        .forEach(button => {
            button.setAttribute(
                "aria-pressed",
                String(button.dataset.page === id)
            );
        });

    // Retrieve the personalised feed
    if (id === "feed") {
        $("timeline").replaceChildren();

        const data = await api("feed");

        moments($("timeline"), data.feed);
    }

    // Retrieve the logged-in user's profile
    if (id === "profile") {
        $("portrait").replaceChildren();

        const data = await api(
            "users?q=" + encodeURIComponent(username)
        );

        const user = data.users.find(
            person => person.username === username
        );

        photo(
            $("portrait"),
            user?.profileImage,
            "Profile picture"
        );

        profileDetails(
            $("portrait"),
            user || { username }
        );
    }
}

// Display the authenticated interface
async function signedIn(name) {
    username = name;

    $("me").textContent = "@" + name;

    $("welcome").hidden = true;
    $("home").hidden = false;
    $("account").hidden = false;

    await page("feed");
}

// Navigation buttons
document.querySelectorAll("nav button")
    .forEach(button => {
        button.onclick = () => run(
            () => page(button.dataset.page)
        );
    });

// Create a text or image Moment
submit("post", async form => {
    const content = form.get("content").trim();

    if (!content) {
        return "Write a Moment first.";
    }

    const image = form.get("image");

    let data;

    // Upload a Moment with a photograph
    if (image.name) {
        data = await api(
            "upload/moment",
            "POST",
            form
        );

    } else {

        // Upload a text-only Moment
        data = await api(
            "contents",
            "POST",
            { content }
        );
    }

    $("post").reset();

    return data.message +
        " Your feed shows only people you follow.";
});

// Update profile picture
submit("picture", async form => {
    const data = await api(
        "upload/profile",
        "POST",
        form
    );

    $("picture").reset();

    await page("profile");

    return data.message;
});

// Search users and Moments
submit("search", async form => {
    const box = $("results");

    box.replaceChildren();

    const kind = form.get("kind");
    const keyword = form.get("q").trim();

    const data = await api(
        kind + "?q=" + encodeURIComponent(keyword)
    );

    // Display matching Moments
    if (kind === "contents") {
        moments(box, data.contents);
        return;
    }

    // Handle empty user results
    if (!data.users.length) {
        add(box, "p", "No matching people.");
    }

    // Display matching users
    for (const user of data.users) {
        const card = add(box, "article");

        card.className = "person";

        photo(card, user.profileImage, user.username);

        profileDetails(card, user);

        if (user.username === username) {
            continue;
        }

        const button = add(card, "button");

        function updateButton() {
            button.textContent = user.isFollowing
                ? "Unfollow"
                : "Follow";

            button.className = user.isFollowing
                ? "light"
                : "";
        }

        updateButton();

        button.onclick = () => run(async () => {
            const result = await api(
                "follow",
                user.isFollowing ? "DELETE" : "POST",
                { username: user.username }
            );

            user.isFollowing = !user.isFollowing;

            updateButton();

            return result.message;
        });
    }
});

// Generate an AI Icebreaker
submit("ice", async form => {
    $("line").textContent = "";

    const data = await api(
        "ai/icebreaker",
        "POST",
        Object.fromEntries(form)
    );

    $("line").textContent = data.icebreaker;
});

// Create an external link
function link(parent, text, url) {
    const anchor = add(parent, "a", text);

    anchor.href = url;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
}

// Display weather, venues and AI recommendations
function showPlan(data) {
    const box = $("ideas");

    box.replaceChildren();

    // Display the AI-generated date plan
    if (data.plan) {
        const card = add(box, "article");

        add(card, "h3", "Your AI date plan");

        add(card, "p", data.plan);

        add(
            card,
            "small",
            "Check prices and opening hours before visiting."
        );
    }

    // Display weather forecast
    const weather = add(box, "article");

    add(
        weather,
        "h3",
        data.location + " · 3-day forecast"
    );

    const forecast = add(weather, "div");
    forecast.className = "forecast-grid";

    for (const day of data.forecast) {
        const item = add(forecast, "div");
        item.className = "forecast-day";

        const date = new Date(day.date + "T12:00:00");

        add(item, "strong", date.toLocaleDateString(
            "en-GB",
            {
                weekday: "short",
                day: "numeric",
                month: "short"
            }
        ));

        add(
            item,
            "span",
            day.maxTempC + "\u00B0C"
        ).className = "temperature";

        add(
            item,
            "small",
            day.maxPrecipitationChancePercent + "% rain"
        );

        add(
            item,
            "small",
            "Sunset " + day.sunset.slice(-5)
        );
    }

    // Weather attribution
    link(
        weather,
        "Weather by Open-Meteo",
        "https://open-meteo.com/"
    );

    // Display nearby venues
    const venues = add(box, "article");

    add(
        venues,
        "h3",
        "Nearby cafés and restaurants"
    );

    if (!data.places.length) {
        add(
            venues,
            "p",
            "No venues found nearby."
        );
    }

    for (const place of data.places) {
        const venue = add(venues, "div");

        venue.className = "venue";

        link(venue, place.name, place.mapUrl);

        if (place.type) {
            add(venue, "span", place.type)
                .className = "venue-type";
        }

        add(venue, "small", place.address);

        link(venue, "View on map", place.mapUrl);
    }

    // Third-party data attribution
    link(
        venues,
        "Powered by Geoapify",
        "https://www.geoapify.com/"
    );

    link(
        venues,
        "© OpenStreetMap contributors",
        "https://www.openstreetmap.org/copyright"
    );
}

// Retrieve the selected location
function query() {
    const location = $("plan").elements.location.value;

    return "?location=" + encodeURIComponent(location);
}

// Clear previous recommendations when inputs change
$("plan").oninput = () => {
    $("ideas").replaceChildren();
};

// Retrieve weather and nearby venues without AI
$("preview").onclick = () => run(async () => {
    const q = query();

    const [weather, venues] = await Promise.all([
        api("weather" + q),
        api("places" + q)
    ]);

    showPlan({
        ...weather,
        places: venues.places
    });
});

// Generate an AI date recommendation
submit("plan", async form => {
    const q = query();

    const data = await api(
        "ai/date-plan" + q,
        "POST",
        {
            budget: Number(form.get("budget")),
            preferences: form.get("preferences")
        }
    );

    showPlan(data);
});

// Initialise the website
signedOut();

// Restore an existing login session
run(async () => {
    const session = await api("login");

    if (session.loggedIn) {
        await signedIn(session.username);
    }
});