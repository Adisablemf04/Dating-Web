// Import modules
import "dotenv/config";
import { MongoClient, ObjectId } from "mongodb";
import {
    mkdirSync,
    writeFileSync,
    readFileSync
} from "node:fs";
import { deflateSync } from "node:zlib";

// Identify synthetic records
const tag = "pomatch-demo-v1";

// Fictional first names
const first = [
    "Aarav", "Leila", "Ryan", "Anika", "Idriss",
    "Chloe", "Keshav", "Aisha", "Ethan", "Maya",
    "Dinesh", "Amelie", "Sameer", "Nadia", "Lucas",
    "Priya", "Zayn", "Alina", "Theo", "Kavya",
    "Kevin", "Zara", "Arjun", "Manon", "Adam",
    "Inaya", "Neil", "Sara", "Yash", "Elena",
    "Dylan", "Meera", "Imran", "Eva", "Nathan",
    "Riya", "Alex", "Sofia", "Rohan", "Jade",
    "Noah", "Divya", "Samira", "Julien", "Amira",
    "Vikash", "Nina", "Aaron", "Alya", "Jay"
];

// Fictional surnames
const last = [
    "Naidoo", "Laurent", "Wong", "Ramdin", "Ali",
    "Morel", "Pillay", "Chan", "Joseph", "Dookun"
];

// Mauritian locations
const towns = [
    "Flic en Flac",
    "Grand Baie",
    "Port Louis",
    "Quatre Bornes",
    "Curepipe",
    "Mahebourg",
    "Vacoas",
    "Moka",
    "Tamarin",
    "Rose Hill"
];

// Interests, biographies and activities
const hobbies = [
    [
        "Photography",
        "Sunset walks",
        "I collect sunset photos",
        "a photo walk"
    ],
    [
        "Hiking",
        "Nature",
        "I love quiet trails",
        "a short hike"
    ],
    [
        "Coffee",
        "Reading",
        "I always have a book in my bag",
        "coffee and a book swap"
    ],
    [
        "Music",
        "Dancing",
        "I make playlists for my friends",
        "a live music night"
    ],
    [
        "Cooking",
        "Street food",
        "I am learning family recipes",
        "a street food tour"
    ],
    [
        "Cycling",
        "Fitness",
        "I ride on weekends",
        "a relaxed bike ride"
    ],
    [
        "Art",
        "Drawing",
        "I sketch the places I visit",
        "a sketching session"
    ],
    [
        "Cinema",
        "Comedy",
        "I love a good comedy",
        "a movie night"
    ],
    [
        "Gardening",
        "Picnics",
        "I grow herbs on my balcony",
        "a picnic"
    ],
    [
        "Board games",
        "Puzzles",
        "I enjoy friendly competition",
        "a board game afternoon"
    ]
];

// Additional biography descriptions
const extras = [
    "I like early mornings",
    "I love spontaneous plans",
    "I am happiest near the sea",
    "I like small groups",
    "I enjoy meeting new people"
];

// Moment variations
const times = [
    "this Saturday",
    "next Sunday",
    "this weekend",
    "next week",
    "on my next day off"
];

const starts = [
    "Anyone up for",
    "Who would join me for",
    "Thinking about",
    "Looking for company for",
    "Making plans for"
];

// Generate a pixel-art PNG profile avatar
function avatar(i) {

    // Convert a number into a four-byte buffer
    function num(n) {
        const b = Buffer.alloc(4);
        b.writeUInt32BE(n >>> 0);
        return b;
    }

    // Create a PNG data chunk
    function chunk(type, bytes) {
        const body = Buffer.concat([
            Buffer.from(type),
            bytes
        ]);

        let crc = -1;

        for (const byte of body) {
            crc ^= byte;

            for (let k = 0; k < 8; k++) {
                crc = (crc >>> 1) ^
                    ((crc & 1) ? 0xedb88320 : 0);
            }
        }

        return Buffer.concat([
            num(bytes.length),
            body,
            num(~crc)
        ]);
    }

    // Select avatar colours
    const bg = [
        0xffd9df,
        0xc3e8df,
        0xffe3b5,
        0xe0d9ff,
        0xcbe6ff
    ][i % 5];

    const skin = [
        0x995335,
        0xd28c60,
        0xf1b68a,
        0xad694a,
        0xe2a374
    ][Math.floor(i / 5) % 5];

    const hair = [
        0x2e2032,
        0x392424,
        0x533126
    ][i % 3];

    const shirt = [
        0x952349,
        0x22596a,
        0x71529a,
        0x146758
    ][i % 4];

    // Create a 128 by 128 pixel image
    const buf = Buffer.alloc(128 * 385);

    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {

            const a = Math.abs(Math.floor(x / 4) - 15.5);
            const b = Math.floor(y / 4);

            let c = bg;

            // Hair
            if (a * a + (b - 13) ** 2 < 100 ||
                (i >= 25 && b >= 12 && b < 26 && a < 10)) {
                c = hair;
            }

            // Clothing
            if (a * a + (b - 35) ** 2 < 170) {
                c = shirt;
            }

            // Neck
            if (a < 3 && b >= 20 && b <= 25) {
                c = skin;
            }

            // Face
            if (a * a + (b - 15) ** 2 < 73 &&
                b > 8 + (i % 3) && a < 7.8) {
                c = skin;
            }

            // Eyes
            if (a === 3.5 && (b === 14 || b === 15)) {
                c = 0x291a26;
            }

            // Smile
            if ((a < 2 && b === 19) ||
                (a === 2.5 && b === 18)) {
                c = 0x752637;
            }

            buf.writeUIntBE(c, y * 385 + 1 + x * 3, 3);
        }
    }

    // Construct the PNG image
    const header = Buffer.concat([
        num(128),
        num(128),
        Buffer.from([8, 2, 0, 0, 0])
    ]);

    return Buffer.concat([
        Buffer.from("89504e470d0a1a0a", "hex"),
        chunk("IHDR", header),
        chunk("IDAT", deflateSync(buf)),
        chunk("IEND", Buffer.alloc(0))
    ]);
}

// Generate synthetic users
const now = Date.now();

const people = first.map((name, i) => {
    const n = Math.floor(i / 10);

    const surname = last[(i + 3 * n) % 10];

    const username = (
        name + "_" + surname
    ).toLowerCase();

    const location = towns[(3 * i + n) % 10];

    const [a, b, bio, activity] = hobbies[i % 10];

    // Fixed IDs prevent duplicate synthetic records
    const id = new ObjectId(
        "506f6d61746368563100" +
        i.toString(16).padStart(4, "0")
    );

    // Create user document
    const user = {
        _id: id,
        seed: tag,
        username: username,
        email: username + "@example.com",
        password: "DemoOnly123!",
        displayName: name + " " + surname,
        age: 20 + (i * 7) % 17,
        location: location,
        interests: [a, b],
        bio: bio + ". " + extras[n] + ".",
        profileImage: "/M01037494/images/" + id + ".png",
        createdAt: new Date(now - 30 * 86400000)
    };

    // Generate two Moments per user
    const posts = [
        starts[n] + " " + activity +
            " near " + location + " " + times[n] + "?",

        "What is your favourite spot for " +
            a.toLowerCase() + " around " + location + "?"
    ];

    return { user, posts };
});

// Prepare Moments and follow relationships
const moments = [];
const links = [];

people.forEach(({ user, posts }, i) => {
    const userId = user._id.toString();

    // Generate 100 Moments
    posts.forEach((content, j) => {
        moments.push({
            seed: tag,
            seedKey: userId + "-" + j,
            userId: userId,
            username: user.username,
            content: content,
            createdAt: new Date(
                now - ((i * 37 + j * 53) % 100 + 1) * 7200000
            )
        });
    });

    // Each user follows four other users
    for (const step of [1, 4, 9, 17]) {
        links.push({
            seed: tag,
            followerId: userId,
            followingId: people[
                (i + step) % 50
            ].user._id.toString(),
            createdAt: new Date(now - 20 * 86400000)
        });
    }
});

// Retrieve database configuration
const { MONGODB_URI, DB_NAME } = process.env;

// Prevent accidental insertion into another database
if (!MONGODB_URI || DB_NAME?.toLowerCase() !== "pomatch") {
    throw Error(
        "Check MONGODB_URI and DB_NAME in the POMATCH .env file."
    );
}

// Connect to MongoDB
const client = new MongoClient(MONGODB_URI, {
    serverSelectionTimeoutMS: 5000
});

try {
    await client.connect();

    const db = client.db(DB_NAME);
    const users = db.collection("users");

    console.log("Connected to MongoDB successfully.");

    const docs = people.map(p => p.user);

    // Protect existing accounts
    const conflict = await users.findOne({
        seed: { $ne: tag },
        $or: ["_id", "username", "email"].map(k => ({
            [k]: {
                $in: docs.map(u => u[k])
            }
        }))
    });

    if (conflict) {
        throw Error(
            "Existing account conflict. Nothing inserted."
        );
    }

    // Create upload folder if necessary
    mkdirSync("uploads", {
        recursive: true
    });

    // Generate and save profile avatars
    docs.forEach((u, i) => {
        const path = "uploads/" + u._id + ".png";
        const png = avatar(i);

        try {
            writeFileSync(path, png, {
                flag: "wx"
            });

        } catch (error) {

            // Preserve existing files
            if (error.code !== "EEXIST" ||
                !readFileSync(path).equals(png)) {

                throw error;
            }
        }
    });

    console.log("50 profile avatars prepared.");

    // Insert records without creating duplicates
    async function insertMissing(name, rows, filter) {
        const collection = db.collection(name);

        const result = await collection.bulkWrite(
            rows.map(row => ({
                updateOne: {
                    filter: {
                        seed: tag,
                        ...filter(row)
                    },
                    update: {
                        $setOnInsert: row
                    },
                    upsert: true
                }
            }))
        );

        // Verify inserted synthetic records
        const total = await collection.countDocuments({
            seed: tag
        });

        console.log(
            name,
            "added:",
            result.upsertedCount,
            "demo total:",
            total
        );

        if (total !== rows.length) {
            throw Error(
                "Unexpected demo count in " + name
            );
        }
    }

    // Insert synthetic users
    await insertMissing("users", docs, u => ({
        _id: u._id
    }));

    // Insert synthetic Moments
    await insertMissing("contents", moments, m => ({
        seedKey: m.seedKey
    }));

    // Insert synthetic follow relationships
    await insertMissing("follows", links, f => ({
        followerId: f.followerId,
        followingId: f.followingId
    }));

    console.log("Pomatch demo data ready.");

} finally {
    await client.close();
}