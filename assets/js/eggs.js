/* Easter eggs: the ghost from the logo is hiding on every page.

   main.js fetches this file only when a visitor asks for it: type "ghost",
   "phish", "password" or "restore", enter the Konami code, or tap the footer
   ghost three times (the big 404 on the error page). A normal visit never
   downloads it. The words are in WORDS, and the days when the ghost has
   something else on its mind are in specialDay().

   Pages about ransomware get the plain card and nothing else: someone may be
   reading them in the middle of an attack.

   To change what the ghost says on a page, edit PAGES or CITIES. Blog posts
   are matched by words in their address, first match wins, so a new post on a
   known topic already has a line and anything else falls back to GENERAL.

   Keep it honest: nothing is stored or sent, no prices, and no claim about
   the business that the page does not already make. Lines must make sense
   without the effect, because visitors who prefer reduced motion get the
   ghost and the card only. */
(function () {
  if (window.ghosxtEgg) return;

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------ WHAT THE GHOST SAYS: [line, effect] ------ */

  const LOST = ["You found me instead of the page. The menu still works.", 'chase'];

  const PAGES = {
    '/': ["That's the whole job: seeing it before it says boo.", 'dark'],
    '/about': ["One engineer, one ghost. Only one of us answers the phone."],
    '/agriculture-it-services': ["I checked the cooler. It's cold in there, and the Wi-Fi is worse."],
    '/backup-disaster-recovery': ["When did you last restore a real file? Not back up. Restore.", 'restore'],
    '/blog': ["Most of what's in here went wrong for somebody else first."],
    '/blog/all': ["The whole list, and you still went looking for a ghost."],
    '/break-fix-vs-managed-it': ["Break-fix is calling after the ghost shows up. Managed is asking why the lights keep flickering."],
    '/case-studies': ["Real clients, no names. I can respect that."],
    '/case-studies/remote-google-workspace-onboarding': ["Five people, two countries, about two weeks. It took me longer to find the light switch."],
    '/cloud-services': ["There is no cloud. There's a login page, and whoever still has the password."],
    '/cmmc-compliance': ["Every control on this page exists because somebody, somewhere, plugged in the wrong USB drive."],
    '/co-managed-it': ["Your IT person deserves a real vacation. I can hold the flashlight."],
    '/contact': ["You found the ghost. The human is at the number below."],
    '/ctpat': ["I can walk through a sealed container. Everyone else needs a log entry."],
    '/cyber-insurance-compliance': ["The form asks if MFA is on everywhere. That word is doing a lot of work."],
    '/cybersecurity': ["Ask what your company looks like to a stranger with a scanner.", 'scan'],
    '/engineering-it-services': ["final_v7_REAL_final.dwg is not a backup."],
    '/google-workspace-mac-it': ["Macs do get haunted. It just looks nicer."],
    '/healthcare-it-services': ["The screen facing the waiting room sees more patients than you do."],
    '/help-desk-it-support': ["You'll still hear 'did you restart it?' here. You'll just hear it from the person who fixes it.", 'reboot'],
    '/hipaa-it-compliance': ["I signed nothing, so I looked at nothing. That's the right order."],
    '/hospitality-it-services': ["Guest Wi-Fi is for guests. Your register is not a guest."],
    '/it-consulting-vcio': ["An IT plan that lives in one person's head is a ghost story waiting for a resignation letter."],
    '/it-for-audited-companies': ["Evidence, or it didn't happen. Blurry photos of ghosts don't count."],
    '/it-support-nonprofits-google-workspace': ["Volunteers move on. Their logins should too. I'm the only one allowed to linger."],
    '/it-support-remote-mac-teams': ["A fully remote team is mostly voices from another room. I feel right at home."],
    '/managed-detection-response': ["It's 2am somewhere, and something just logged in. Somebody should be looking.", 'scan'],
    '/managed-it-cost-monterey-county': ["I checked the math on this page twice. I have the time."],
    '/managed-it-services': ["In a good month of managed IT, nothing happens. This was the exciting part."],
    '/manufacturing-it-services': ["That shop floor PC nobody is allowed to touch? That's the one I'd haunt."],
    '/monterey-county': ["Home base. I know which offices have good Wi-Fi and which ones just say they do.", 'fog'],
    '/msp-partners': ["White label means your client never sees me. I've trained for this my whole afterlife."],
    '/network-design': ["This page is split into boxes on purpose. Your network should be too.", 'xray'],
    '/pci-compliance': ["If there's a card number on a sticky note by the register, I've already read it."],
    '/penetration-testing': ["You poked a website until something hidden answered. That's a pen test with better manners."],
    '/pricing': ["The prices are published. The only thing hidden on this page was me."],
    '/privacy-policy': ["You read a privacy policy. That makes two of us."],
    '/professional-services-it': ["The client file you emailed to yourself in 2019 is still there. It misses you."],
    '/property-management-it-services': ["I've lived in this building for years. Nobody ever changed the gate code."],
    // No effect here on purpose: some of these readers are having a real one.
    '/ransomware-recovery': ["If this is a real one, skip the ghost and call the number below. Just looking? Test a restore this week."],
    '/remote-it-support': ["Fixing things without being in the room is most of what ghosts do.", 'reboot'],
    '/san-benito-county': ["Too small for the big providers, they said. I fit just fine."],
    '/santa-clara-county': ["Of all the counties I haunt, this one has the most servers. Yours still needs a backup."],
    '/santa-cruz-county': ["The fog is not me. The slow Wi-Fi is not the fog.", 'fog'],
    '/service-area': ["Four counties, and I've never once been stuck on Highway 101.", 'fog'],
    '/services': ["Everything on this list earns its place. I'm not on the list, and I'm not on the invoice."],
    '/support': ["Try turning it off and on again. If that doesn't do it, the number below gets you a person.", 'reboot'],
    '/trucking-it-services': ["A truck whose driver can't log in is just parked. Expensively."],
    '/voip-business-phone-systems': ["Phones that die when the office loses power are a haunting. This page is the exorcism."],
    '/website-development': ["No templates, no page builders. Just boxes, and now you've seen all of them.", 'xray'],
    '/zero-trust-security': ["Every door asks, every time, even the one you just walked through. That's zero trust.", 'verify'],
  };

  // City pages: [name, line, effect on the main city page].
  const CITIES = {
    'aptos': ['Aptos', "Aptos has a concrete ship that hasn't sailed in decades. I've met servers like that."],
    'capitola': ['Capitola', "A busy Saturday in the Village is a bad time to learn how old the register is."],
    'carmel': ['Carmel', "Carmel likes things discreet. I was doing fine until you came looking.", 'fog'],
    'carmel-valley': ['Carmel Valley', "Wine gets better sitting in a dark room for years. Servers don't."],
    'castroville': ['Castroville', "An artichoke has layers, thorns and something worth protecting in the middle. That's a security plan."],
    'gilroy': ['Gilroy', "I'm told the garlic keeps the other kind out."],
    'gonzales': ['Gonzales', "Every pallet leaving Gonzales needs a label. How many of your computers can print one?"],
    'greenfield': ['Greenfield', "Too far, said the other IT companies. I came through the wall."],
    'hollister': ['Hollister', "The ground here moves a little every year. Keep one backup somewhere it doesn't."],
    'marina': ['Marina', "New walls going up all over Marina. Run the cable first. I can walk through drywall, Cat6 can't.", 'fog'],
    'monterey': ['Monterey', "Cannery Row ran on sardines until the sardines stopped showing up. Have a second plan.", 'fog'],
    'morgan-hill': ['Morgan Hill', "Morgan Hill is named after a person, not a hill. Check your assumptions, starting with the backup."],
    'pacific-grove': ['Pacific Grove', "The butterflies got the whole town nicknamed after them. I got a footer.", 'fog'],
    'prunedale': ['Prunedale', "Prunedale has no downtown, so I mostly haunt Highway 101."],
    'salinas': ['Salinas', "Steinbeck put Salinas on paper. Please don't do that with your passwords.", 'fog'],
    'san-jose': ['San Jose', "There's a house in San Jose with stairs that go nowhere. I've seen networks like that."],
    'san-juan-bautista': ['San Juan Bautista', "The bell tower in Vertigo was a special effect. So is half the gear on some network maps."],
    'santa-cruz': ['Santa Cruz', "At the Mystery Spot nothing looks level and nobody minds. In a server closet, somebody should mind.", 'fog'],
    'scotts-valley': ['Scotts Valley', "Hitchcock kept a house in these hills. He knew the scary part is what nobody saw coming."],
    'seaside': ['Seaside', "You get the ocean view. The salt air gets the equipment.", 'fog'],
    'watsonville': ['Watsonville', "Strawberries don't wait for Monday. Neither does a full hard drive.", 'fog'],
  };

  // The service pages written for each city. {city} is filled in.
  const FAMILIES = {
    'cloud-services': ["Clouds over {city} come and go. The one with your files shouldn't."],
    'cybersecurity': ["Checked {city}: one ghost, harmless. The ones to worry about never say boo.", 'scan'],
    'it-help': [null, 'reboot'],
    'web-design': ["Every good {city} website is just boxes in the right order.", 'xray'],
  };

  // Blog posts: [words in the address, line, effect]. First match wins.
  const TOPICS = [
    // Messages, calls and visitors that are not what they say they are
    [/gift-card/, "No boss in history has urgently needed gift cards."],
    [/voice-clone/, "If the boss calls and asks for a wire, hang up and call back. I can do voices too."],
    [/hiring-fraud/, "Great resume, camera always off, never seen in person. I could get that job."],
    [/clicked-phishing/, "You clicked. It happens. Fast and honest beats embarrassed and quiet."],
    [/typosquat|lookalike/, "An r and an n sitting close together make a very good m. Your eyes won't warn you.", 'quiz'],
    [/qr-code/, "A QR code is a link you can't read. That should bother you more than I do."],
    [/smishing/, "Your package isn't delayed. You didn't order a package."],
    [/vishing/, "Caller ID says whatever the caller wants it to say. Right now it says Boo."],
    [/callback-phishing/, "The invoice is fake. The phone number on it is real, and very friendly."],
    [/calendar-invite/, "You have a meeting at three that nobody on your team sent. Boo.", 'quiz'],
    [/browser-in-the-browser/, "Try dragging that login window off the page. A real one can leave.", 'quiz'],
    [/captcha/, "No real captcha has ever asked you to press Windows and R."],
    [/device-code/, "If you didn't start the sign-in, don't finish it.", 'verify'],
    [/esignature/, "You have a document to sign. Did anyone tell you one was coming?", 'quiz'],
    [/voicemail/, "A voicemail you have to sign in to hear is not a voicemail.", 'quiz'],
    [/written-phishing/, "The typos used to give them away. Nobody misses those typos more than I do.", 'quiz'],
    [/phishing-simulation/, "This was a test. You found me, so you passed.", 'quiz'],
    [/report-suspicious/, "The report button only works if nobody gets teased for using it.", 'quiz'],
    [/external-sender/, "EXTERNAL: this ghost came from outside your organization.", 'quiz'],
    [/email-authentication/, "Without DMARC, anyone can be you in an email. I tried being you. It's a lot of meetings.", 'quiz'],
    [/email-bombing/, "Hundreds of newsletters in an hour are hiding one real email. Find it before you delete the rest."],
    [/email-encryption/, "Regular email is closer to a postcard than a letter."],
    [/forwarding-rule/, "Check your inbox rules. One you didn't write is worse than a ghost."],
    [/bounce-back/, "Mail coming back that you never sent. Now that's a ghost story."],
    [/out-of-office/, "An auto-reply with your travel dates is also useful to people who aren't your clients."],
    [/email-attachments/, "invoice.pdf.exe is not a PDF that went to college."],
    [/personal-email/, "When they leave, the client list in their personal inbox leaves with them."],
    [/email-compromise/, "The email is from your vendor. The bank account isn't.", 'quiz'],
    [/bank-detail/, "New bank details by email? Call the number you already had, not the one in the email."],
    [/payroll-diversion/, "Your employee changed banks by email, on a Thursday, and is suddenly very polite."],
    [/tax-season/, "Nobody at the IRS opens with a text."],
    [/tech-support-scam/, "A pop-up with a phone number isn't a diagnosis. Your computer has a power button."],
    [/malvertising/, "The first search result paid to be first. Ask why."],
    [/chrome-update/, "Chrome updates itself. It has never once asked a website to do it."],
    [/one-star-review/, "One star. Did not haunt. Would not recommend."],
    [/social-media/, "If your business page starts selling crypto, that wasn't a rebrand."],
    [/teams-help-desk/, "A stranger on Teams wants to help with a problem you never reported. How thoughtful."],
    [/in-person-access/, "If someone at the front desk says they're from IT, call IT."],
    [/silent-ransom/, "They call first, they sound helpful, and they ask to connect. At least I only say boo."],
    [/usb-drop/, "Found a USB drive in the parking lot? No you didn't."],
    [/evil-twin/, "Two networks named Lobby_WiFi. One of them is me."],
    [/tailgating/, "Holding the door is polite. Ask me how I get into buildings.", 'verify'],
    [/pos-malware|skimming/, "Wiggle the card reader. If part of it comes off, that part isn't yours."],
    [/toll-fraud/, "Ninety calls to a country you've never called, all on a Saturday night. I was home."],
    [/sim-swap/, "No signal for no reason? Call the carrier from another phone, then check your accounts."],
    [/verification-code/, "A code you didn't ask for can mean somebody else just typed your password."],
    [/unrecognized-sign-in/, "It wasn't me. Skip the link in the alert, open the account yourself, and look."],

    // Passwords, sign-in and access
    [/password-spray/, "Season, year, exclamation point. That's not a password, that's a forecast."],
    [/credential-stuffing/, "One password used everywhere is a master key you mailed to strangers."],
    [/password-expiration/, "Making people change it every 90 days is how you get Password5."],
    [/password-manager/, "If I can guess it from the photo on your desk, so can they."],
    [/infostealer/, "Your browser remembers every password. So does whatever came with those free fonts.", 'scan'],
    [/passkey/, "You can't phish a password that doesn't exist.", 'verify'],
    [/mfa-fatigue/, "If your phone asks forty times whether it's you, the answer is still no."],
    [/phishing-resistant/, "A code can be read out loud to a stranger. A key can't.", 'verify'],
    [/multi-factor/, "One lock is a suggestion.", 'verify'],
    [/single-sign-on/, "One good door with one good lock beats forty doors and a wish.", 'verify'],
    [/conditional-access/, "A sign-in from two countries in the same hour. Even I can't do that.", 'verify'],
    [/session-hijack/, "They didn't steal your password. They stole the part where you already typed it."],
    [/oauth/, "That app wants to read your mail and act as you. It asked so nicely."],
    [/shared-login/, "When five people share a login, the log shows one very busy person."],
    [/break-glass/, "In case of emergency, break glass. Check first that someone knows where the glass is."],
    [/password-reset/, "'Hi, it's me, I forgot my password.' That sentence has opened a lot of doors.", 'verify'],
    [/local-admin/, "Nobody needs admin rights to read email. Not even you, boss.", 'verify'],
    [/privileged-access/, "If everyone is an admin, so is whoever phishes any one of them.", 'verify'],
    [/non-human/, "Service accounts never quit, never sleep, and nobody remembers hiring them. Sound familiar?"],
    [/dormant/, "Accounts nobody uses that can still log in. Those are my people."],
    [/identity-hardening/, "Five people, five logins. So whose inbox is also the admin?"],
    [/offboard-contractor/, "The contractor left in March. The login didn't."],
    [/offboarding/, "People should leave like I do: completely, and without the Wi-Fi password."],
    [/onboarding/, "Day one: a laptop, a login, and only the folders they need. The ghost comes on day two."],
    [/insider/, "The call is coming from inside the house."],

    // AI and software nobody approved
    [/22-seconds/, "Twenty-two seconds isn't long. It took you longer than that to find me.", 'scan'],
    [/firefox/, "Two hundred seventy-one bugs in one run. Update the browser, then read the rest.", 'reboot'],
    [/ai-acceptable/, "Your team already has an AI policy. It's called whatever works."],
    [/browser-agent/, "A browser that clicks for you will also click for whoever wrote the page."],
    [/notetaker/, "There was one extra attendee in that meeting. This time it wasn't me."],
    [/oversharing/, "Copilot can only find what your permissions already gave away."],
    [/price-lock/, "A locked price is nice. A locked admin account is nicer."],
    [/shadow-ai/, "They don't call it shadow AI because it's spooky. It's a little spooky."],
    [/shadow-it/, "Software nobody approved, nobody supports and everybody uses. I respect the haunting."],

    // Updates and the flaws they fix
    [/december-2026-patch/, "The last Patch Tuesday of the year. Nobody told the attackers it was a holiday.", 'reboot'],
    [/november-2026-patch/, "Your updates are ready. They've been ready since Tuesday.", 'reboot'],
    [/october-2026-patch/, "Fourteen hundred fixes. And you thought your office was drafty.", 'reboot'],
    [/september-2026-patch/, "Nine hundred sixty-six fixes, and the hard part is still the restart button.", 'reboot'],
    [/august-2026-patch/, "'Remind me later' is not a patch schedule.", 'reboot'],
    [/july-2026-patch/, "A record number of fixes is also a record number of holes.", 'reboot'],
    [/june-2026-patch/, "An update that never got its restart is only pretending to be installed.", 'reboot'],
    [/patch-tuesday/, "The restart you keep postponing is the one that finishes the fix.", 'reboot'],
    [/patch-management/, "Updates install themselves, right up until the one that didn't.", 'reboot'],
    [/legacyhive/, "LegacyHive. The bugs have better ghost names than the ghosts now.", 'reboot'],
    [/nightmare-eclipse/, "Six zero-days from someone called Nightmare-Eclipse, and I'm the one hiding in a footer."],
    [/miniplasma/, "Public exploit, no patch. This is the part of the movie where you check the locks."],
    [/yellowkey/, "One of these gets past disk encryption with a USB stick. I just use the wall."],
    [/exchange-server/, "If your mail server lives in a closet, it needs more attention than I do.", 'reboot'],
    [/sharepoint-server/, "A server nobody patches is a server somebody else runs.", 'reboot'],
    [/vpn-edge/, "The thing guarding the door needs updates too.", 'reboot'],
    [/nas-flaw/, "That little box with the blinking lights holds everything and gets updated never."],
    [/php-vulnerability/, "Your website runs on something. When did that something last get updated?", 'xray'],
    [/funnel-builder/, "Nobody remembers installing that plugin. It remembers you.", 'xray'],
    [/tech-roundup/, "This week in things that go bump in the network."],
    [/windows-10-esu/, "Extended support is life support. It was never going to be the cure.", 'reboot'],
    [/windows-10/, "Windows 10 is officially one of us now.", 'reboot'],

    // Backups, outages and plans
    // No effect here: somebody may be reading this one in the middle of it.
    [/ransomware/, "Ransom note on the screen right now? Skip the ghost and call the number below. Just reading? Test a restore this week."],
    [/data-theft/, "They didn't lock the files. They read them, and sent a bill."],
    [/google-workspace-backup/, "The trash empties itself. That's not a backup, that's a countdown.", 'restore'],
    [/365-backup/, "The recycle bin has a timer. Your backup shouldn't.", 'restore'],
    [/backup-disaster/, "A backup nobody has restored is a rumor.", 'restore'],
    [/psps/, "When they turn the power off on purpose, I get the place to myself. Plan to spoil it.", 'dark'],
    [/ups-battery/, "That beeping in the closet isn't me. It's the battery, and it's been asking for a while.", 'dark'],
    [/internet-outage/, "One internet line means one backhoe between you and an unplanned day off."],
    [/business-continuity/, "If the plan is saved on the server that's down, it's not a plan.", 'restore'],
    [/incident-response/, "Nobody opens an incident plan for the first time and thinks: good timing."],
    [/tabletop/, "The cheapest way to find the hole in a plan is to read it out loud to the people in it."],
    [/breach-notification/, "There is no small-business exemption. I looked."],
    [/data-breach/, "Breach letters are the only mail that gets less welcome the more official it looks."],
    [/lost-stolen/, "The laptop is gone. The next hour is still yours."],

    // Networks, devices and buildings
    [/firewall/, "The box the internet company left in the closet is not a security plan."],
    [/segmentation/, "Your thermostat and your payroll shouldn't be on speaking terms.", 'xray'],
    [/dns-filter/, "The safest bad website is the one that never loads."],
    [/exposed-rdp/, "Remote Desktop open to the internet is a door with a welcome mat and a spotlight."],
    [/server-room/, "I haunt a lot of server closets. Yours shouldn't also store the mop."],
    [/copier/, "The copier has a hard drive. Think about what you've copied."],
    [/cameras/, "I don't show up on camera. Make sure everyone else does."],
    [/iot-device/, "The camera, the thermostat and the fish tank are all on your network. The fish have no idea."],
    [/disk-encryption/, "A stolen laptop with encryption is a paperweight. Without it, it's a filing cabinet."],
    [/disposal/, "Deleting a file takes it off the list, not off the drive. Trust me on the afterlife."],
    [/asset-management/, "You can't protect the laptop you forgot you bought.", 'scan'],
    [/replacement-cycle/, "If it takes longer to start than the coffee, it has crossed over.", 'reboot'],
    [/mobile-device/, "The phone left in the taxi still has your email on it. Unless you planned for that."],
    [/byod/, "Their phone, your data. Decide who keeps which half before the last day."],
    [/mac-fleet/, "A Mac nobody enrolled is a very pretty mystery."],
    [/business-travel/, "The person in the next seat read that contract too."],
    [/video-conference/, "Count the faces, then count the participants."],
    [/fileless/, "Malware with no file. Finally, something I can relate to.", 'scan'],
    [/(browser|chrome|edge)-extension/, "That free coupon extension can read every page you open. It says hi.", 'scan'],

    // Data, vendors and paperwork
    [/external-links/, "That share link from three projects ago still opens. For anyone."],
    [/misconfiguration/, "'Anyone with the link.' Read those four words again, slowly."],
    [/loss-prevention/, "Not every leak is a break-in. Some are just an attachment and the wrong Chris."],
    [/data-retention/, "You can't leak what you shredded on schedule."],
    [/saas-subscription/, "You're paying for software that only ghosts log into."],
    [/supply-chain/, "You locked the door. They came in with the update."],
    [/third-party-risk/, "Your vendors have keys. Count the keys."],
    [/questionnaire/, "'N/A' is an answer. It's also a follow-up question."],
    [/insurance/, "Answer the form like somebody will check. Somebody will, on the worst day."],
    [/hipaa/, "Patient data doesn't belong in a text message, a personal inbox or a ghost story."],
    [/domain-name/, "The whole company hangs off one domain renewal. Whose credit card is it on?"],
    [/dark-web/, "The dark web has a very long list of old passwords. Check whether one is yours.", 'scan'],
    [/audit-logs/, "No logs, no proof, no idea. That's how real ghosts get made.", 'scan'],
    [/attack-surface/, "Count everything you have facing the internet. Now add the one you forgot. That's the one.", 'scan'],
    [/vulnerability-scan/, "The scan finds the open window. Somebody still has to get up and close it.", 'scan'],
    [/risk-assessment/, "Write down what would hurt most to lose. Now check who can delete it.", 'scan'],
    [/awareness-month/, "October is Cybersecurity Awareness Month. I prefer the other thing October is known for."],
    [/holiday/, "Attackers love a long weekend. The office is empty and the only one watching is me."],
    [/cybersecurity-cost/, "The cheap option has a second invoice. It just arrives later."],
    [/cybersecurity-services/, "Good security is like a good ghost: always there, rarely seen."],
    [/10-essentials/, "Ten essentials. The one you skipped is the one that gets tested."],
    [/mistakes/, "Mistake number zero is 'who would bother with us?'"],

    // Running IT, moving to the cloud, websites
    [/budget/, "Leave a line in the budget for the thing nobody saw coming. Or hire someone who does."],
    [/services-cost/, "The number is on the pricing page. No form, no callback, no seance."],
    [/do-i-need/, "Sign number eight: you're reading this at work because something is loading."],
    [/tech-support/, "If a restart fixed it, good. If it comes back tomorrow, it was never fixed.", 'reboot'],
    [/it-setup/, "Set up the admin account before the espresso machine. I know, it's close."],
    [/it-support-vs/, "One shows up when it breaks. The other is why it didn't."],
    [/quickbooks/, "'Can't complete the current action' is also what I say about Mondays.", 'reboot'],
    [/switching-it/, "Get the passwords before the goodbye."],
    [/best-it-support/, "Call each one at 4:55 on a Friday. That's the whole comparison."],
    [/top-managed/, "Ask every company on this list the same thing: who exactly picks up the phone?"],
    [/cloud-services/, "Moving to the cloud is mostly finding out what you have."],
    [/365-vs-google/, "Both of them will happily share a folder with the entire internet. Choose carefully."],
    [/security-settings/, "The defaults were picked by someone who has never met your staff."],
    [/settings-to-turn-on/, "The setting was there the whole time. It was just off."],
    [/onedrive/, "It's in OneDrive. Or SharePoint. Or Teams, which is SharePoint. Good luck in there."],
    [/accessibility/, "Unplug the mouse and try your own site. If you get lost, so did a customer.", 'xray'],
    [/website-cost/, "Every website is boxes. The expensive part is knowing where they go.", 'xray'],
    [/website-redesign/, "If the footer still says 2019, your website is haunted. Not by me.", 'xray'],
    [/website-design/, "Ask to see a site they built three years ago. New ones always look good.", 'xray'],

    // Industries
    [/seasonal/, "Seasonal crew, permanent passwords. That's backwards."],
    [/agriculture/, "The pack line stops for two reasons: a jam or a login. Only one of those is mine."],
    [/trucking/, "Check the tires, check the brakes, check who still has the dispatch password."],
    [/manufacturing/, "The machines get a maintenance schedule. The PC running them gets a note that says do not touch."],
    [/hospitality/, "Table nine wants the Wi-Fi password. Table nine doesn't need the register's Wi-Fi."],
    [/engineering/, "Revision 14 is on a laptop that just left for vacation."],
    [/professional-services/, "Tax season is a bad time to find out where the backups aren't."],
    [/property-management/, "Forty units, one password, and it's the name of the building."],

    // Broad matches, last on purpose, for posts written after this list
    [/zero-day|cve-\d|vulnerab|exploit/, "A fix you haven't installed is just news.", 'reboot'],
    [/phishing|scam|fake|impersonat/, "Slow down. Whoever is rushing you is counting on it.", 'quiz'],
    [/password|sign-in|login|mfa|two-factor/, "One lock is a suggestion.", 'verify'],
    [/backup|restore/, "A backup nobody has restored is a rumor.", 'restore'],
    [/website|wordpress/, "Every website is boxes. The expensive part is knowing where they go.", 'xray'],
  ];

  const GENERAL = [
    "Turn on MFA. That's not a joke, I just had your attention.",
    "The quiet problems are the expensive ones. That's why we go looking.",
    "Somebody in your office knows which password is on the sticky note. Boo.",
    "There's a ghost on every page here. They don't all say the same thing.",
    "I don't keep a record of who finds me.",
    "Read the address bar before you type a password. Two seconds, every time.",
  ];
  // Only worth saying to someone with a keyboard.
  if (window.matchMedia('(hover: hover)').matches) {
    GENERAL.splice(2, 0, "I answer to more than my name. Type phish, password or restore.");
  }

  // Days that change the first line and the effect on every page, by the
  // visitor's own calendar.
  function specialDay(now) {
    const day = now.getDate();
    const weekday = now.getDay();
    if (now.getMonth() === 9 && day === 31) return ["Happy Halloween. If the lights ever go out for real, know who you're calling first.", 'dark'];
    if (now.getMonth() === 11 && day >= 23 && day <= 25) return ["Happy holidays. Attackers like an empty office, so lock the screens before you lock the door.", 'frost'];
    if (weekday === 5 && day === 13) return ["Friday the 13th. Skip the ladders and test a backup: restore one real file today.", 'restore'];
    // Patch Tuesday is the second Tuesday of the month.
    if (weekday === 2 && day > 7 && day < 15) return ["It's Patch Tuesday. Microsoft's monthly fixes land today, so save your work and restart when it asks.", 'reboot'];
    return null;
  }

  // Card titles for effects that happened. Everything else opens with "Boo."
  const TITLES = {
    chase: 'Caught me.',
    dark: 'You found me.',
    frost: 'Thanks. It was cold in there.',
    quiz: 'Good eye.',
    reboot: 'Turned it off and on again.',
    restore: 'Restored from backup.',
    scan: 'Scan complete: 1 ghost found.',
    verify: 'Still you? Good.',
    xray: 'X-ray of this page.',
  };

  function pathHash(path) {
    return Array.from(path).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
  }

  function readingLine(post) {
    const total = post.offsetHeight - window.innerHeight;
    const passed = total > 0 ? Math.min(Math.max(-post.getBoundingClientRect().top / total, 0), 1) : 1;
    const percent = Math.round(passed * 100);
    if (percent < 3) return "You found me before you read a word. Bold.";
    if (percent > 97) return "You made it to the end. The fix is the part where you go do it.";
    return "You're " + percent + "% of the way through this one. I'll wait.";
  }

  function eggForPage() {
    const path = location.pathname.replace(/\.html$/, '').replace(/\/(index)?$/, '') || '/';
    const parts = path.match(/^\/(?:(cloud-services|cybersecurity|it-help|web-design)-)?([a-z-]+)$/) || [];
    const city = CITIES[parts[2]];
    const post = document.querySelector('main.blog-post');
    const lines = [];
    let effect;
    if (document.querySelector('.error-page')) {
      lines.push(LOST[0]);
      effect = LOST[1];
    } else if (PAGES[path]) {
      lines.push(PAGES[path][0]);
      effect = PAGES[path][1];
    } else if (city) {
      const family = FAMILIES[parts[1]] || [];
      if (family[0]) lines.push(family[0].replace('{city}', city[0]));
      lines.push(city[1]);
      effect = family[1] || city[2];
    } else {
      const topic = TOPICS.find((row) => row[0].test(path));
      if (topic) {
        lines.push(topic[1]);
        effect = topic[2];
      }
    }
    if (post) lines.push(() => readingLine(post));
    const start = pathHash(path) % GENERAL.length;
    const quiet = /ransomware/.test(path);
    const today = !quiet && specialDay(new Date());
    if (today) {
      lines.unshift(today[0]);
      effect = today[1];
    }
    return { quiet: quiet, lines: lines.concat(GENERAL.slice(start), GENERAL.slice(0, start)), effect: effect, seed: pathHash(path) };
  }

  /* ------ PUTTING THINGS ON THE PAGE, AND TAKING THEM ALL OFF AGAIN ------ */

  function el(tag, cls, attrs, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    Object.keys(attrs || {}).forEach((name) => node.setAttribute(name, attrs[name]));
    if (text) node.textContent = text;
    return node;
  }

  function button(cls, text, fn, attrs) {
    const node = el('button', cls, Object.assign({ type: 'button' }, attrs), text);
    node.addEventListener('click', fn);
    return node;
  }

  // Everything an egg adds goes through a scope, so ending the scope leaves
  // the page exactly as it was.
  function makeScope() {
    const undo = [];
    return {
      onEnd(fn) {
        undo.push(fn);
      },
      add(node, parent) {
        (parent || document.body).appendChild(node);
        undo.push(() => node.remove());
        return node;
      },
      on(target, type, fn) {
        target.addEventListener(type, fn);
        undo.push(() => target.removeEventListener(type, fn));
      },
      after(ms, fn) {
        const id = setTimeout(fn, ms);
        undo.push(() => clearTimeout(id));
      },
      every(ms, fn) {
        const id = setInterval(fn, ms);
        undo.push(() => clearInterval(id));
      },
      end() {
        while (undo.length) undo.pop()();
      },
    };
  }

  const CSS = [
    'body{--gx-bottom:24px}',
    // While the ghost is out, its spot in the footer is empty.
    '.footer-brand img,.footer-brand .snow-hat{visibility:hidden}',
    '.gx-card,.gx-pill{box-sizing:border-box;background:#fff;color:#000;border:1px solid rgba(0,0,0,.14);border-radius:12px;box-shadow:0 12px 36px rgba(0,0,0,.22);font-family:Roboto,sans-serif;font-size:16px;line-height:1.5;font-weight:400;text-align:left}',
    '.gx-card{position:fixed;right:24px;bottom:var(--gx-bottom);z-index:100001;width:370px;padding:54px 20px 14px;border-left:4px solid #b71c1c;animation:gx-rise .35s ease-out}',
    '.gx-card:focus,.gx-card:focus-visible{outline:none;border-radius:12px}',
    '.gx-title{margin:0 0 4px;padding:0;font-size:18px;line-height:1.3;font-weight:700;color:#000}',
    '.gx-line{margin:0 0 12px;padding:0;font-size:16px;line-height:1.5;color:#000;overflow-wrap:anywhere}',
    '.gx-card button,.gx-pill button,.gx-find{touch-action:manipulation}',
    '.gx-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
    '.gx-btn{min-height:44px;margin:0;padding:10px 12px;border:0;border-radius:8px;background:#b71c1c;color:#fff;font-family:inherit;font-size:14px;line-height:1.2;font-weight:600;cursor:pointer}',
    '.gx-btn:hover{background:#8b0000}',
    '.gx-call{display:inline-flex;align-items:center;min-height:44px;margin-left:8px;color:#b71c1c;font-size:14px;font-weight:600;text-decoration:underline;text-underline-offset:2px}',
    // The practice email. It scrolls inside the card on short screens.
    '.gx-mail{max-height:calc(100vh - 340px);min-height:96px;margin:0 0 12px;overflow:auto;border:1px solid rgba(0,0,0,.2);border-radius:8px}',
    '.gx-mail button{display:block;box-sizing:border-box;width:100%;min-height:44px;margin:0;padding:8px 12px;border:0;border-bottom:1px solid rgba(0,0,0,.1);border-radius:0;background:#fff;color:#000;font-family:inherit;font-size:14px;line-height:1.4;font-weight:400;text-align:left;overflow-wrap:anywhere;cursor:pointer}',
    '.gx-mail button:last-child{border-bottom:0}',
    '.gx-mail button:hover{background:#f5f5f5}',
    '.gx-mail button:focus-visible{outline-offset:-3px}',
    '.gx-mail .gx-hit,.gx-mail .gx-hit:hover{background:#fdecec;box-shadow:inset 4px 0 #b71c1c}',
    '.gx-mail b{display:block;color:#b71c1c;font-size:13px;font-weight:700}',
    '.gx-close{position:absolute;top:4px;right:4px;width:44px;height:44px;margin:0;padding:0;border:0;background:none;color:#000;font-family:inherit;font-size:26px;line-height:1;cursor:pointer}',
    '.gx-card :focus-visible,.gx-pill :focus-visible{outline:3px solid #000;outline-offset:2px;border-radius:8px}',

    '.gx-ghost,.gx-bob{display:block;width:96px;height:96px}',
    '.gx-ghost{pointer-events:none}',
    '.gx-bob{position:relative;animation:gx-bob 2.6s ease-in-out 3}',
    '.gx-bob img,.gx-bob svg{position:absolute;left:0;top:0;display:block;width:96px;height:96px;max-width:none}',
    '.gx-eye{transition:transform .12s ease-out}',
    '.gx-lids{transform-origin:57px 104px;animation:gx-blink 3.4s 1s 3}',
    '.gx-card .gx-ghost{position:absolute;left:12px;top:-48px;animation:gx-pop .4s ease-out}',

    '.gx-pill{position:fixed;left:50%;bottom:var(--gx-bottom);transform:translateX(-50%);z-index:100003;display:flex;align-items:center;gap:14px;width:max-content;max-width:calc(100vw - 24px);padding:8px 8px 8px 16px}',
    '.gx-find{position:absolute;margin:0;padding:0;border:0;border-radius:50%;background:none;cursor:pointer}',
    '.gx-stage{position:fixed;left:0;top:0;right:0;bottom:0;z-index:100002;overflow:hidden;touch-action:none;animation:gx-fade .2s ease-out}',
    '.gx-dark{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;background:radial-gradient(circle at var(--x,50%) var(--y,50%),rgba(0,0,0,0) 70px,rgba(0,0,0,.6) 115px,rgba(0,0,0,.97) 165px)}',
    '.gx-ice{position:absolute;left:0;top:0;width:100%;height:100%;cursor:grab}',
    '.gx-behind{position:absolute;left:50%;top:42%;margin:-48px 0 0 -48px}',
    '.gx-run{position:fixed;left:0;top:0;z-index:100002;transition:transform .6s cubic-bezier(.3,1.3,.5,1)}',

    '.gx-tv{position:fixed;left:0;top:0;right:0;bottom:0;z-index:100002}',
    '.gx-tv i{position:absolute;left:0;right:0;height:51%;background:#000}',
    '.gx-tv i:first-child{top:0;transform-origin:top}',
    '.gx-tv i:nth-child(2){bottom:0;transform-origin:bottom}',
    '.gx-tv b{position:absolute;left:0;right:0;top:50%;height:3px;background:#fff}',
    '.gx-tv p{position:absolute;left:24px;right:24px;top:50%;margin:-14px 0 0;color:#fff;font-family:Roboto,sans-serif;font-size:18px;line-height:28px;font-weight:400;text-align:center}',
    '.gx-beam{position:fixed;left:0;right:0;top:0;height:160px;z-index:100002;pointer-events:none;background:linear-gradient(rgba(183,28,28,0),rgba(183,28,28,.2));border-bottom:2px solid #b71c1c}',
    '.gx-fog,.gx-swarm{position:fixed;left:0;top:0;right:0;bottom:0;z-index:100000;pointer-events:none;overflow:hidden}',
    '.gx-fog i{position:absolute;width:170vmax;height:110vmax;border-radius:50%;background:radial-gradient(closest-side,rgba(236,239,242,.97) 45%,rgba(236,239,242,0))}',
    '.gx-swarm img{position:absolute;bottom:-110px;max-width:none}',

    '@keyframes gx-rise{from{opacity:0;transform:translateY(16px)}}',
    '@keyframes gx-pop{from{opacity:0;transform:translateY(28px) scale(.6)}}',
    '@keyframes gx-fade{from{opacity:0}}',
    '@keyframes gx-bob{50%{transform:translateY(-6px)}}',
    '@keyframes gx-blink{0%,92%,100%{transform:none}96%{transform:scaleY(.08)}}',

    // Phones: clear the Call and Book bar where the page has one.
    '@media (max-width:968px){body{--gx-bottom:calc(var(--mobile-cta-bar-height,61px) + 12px + env(safe-area-inset-bottom))}body.no-mobile-cta-bar{--gx-bottom:calc(12px + env(safe-area-inset-bottom))}.gx-card{left:12px;right:12px;width:auto;max-width:440px;margin:0 auto}}',
    // Short windows and high zoom: no overhang, and the card can scroll.
    '@media (max-height:430px){.gx-card{bottom:8px;max-height:calc(100vh - 16px);padding-top:14px;overflow:auto}.gx-card .gx-ghost{display:none}.gx-title{padding-right:36px}}',
  ].join('\n');

  const XRAY = 'body>*:not([class^="gx-"]),body>*:not([class^="gx-"]) *:not(:focus-visible){outline:1px solid rgba(183,28,28,.5)!important;outline-offset:-1px!important}';

  /* ------ THE GHOST: the real logo, with eyes that can look around ------ */

  // Eye centres and tilt, measured on the 160px logo. In the logo each eye is
  // a white oval sitting up and to the right of a red one, so moving the white
  // oval is what makes the ghost look somewhere.
  const EYES = [[41.8, 104.4, 11], [72, 104.1, -7.6]];
  const LOGO = '/assets/img/ghosxt-logo-160.webp';
  let ghosts = 0;

  function makeGhost(scope) {
    const id = 'gx-eye' + (ghosts += 1);
    const svgEl = (tag, attrs) => {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
      Object.keys(attrs).forEach((name) => node.setAttribute(name, attrs[name]));
      return node;
    };
    const oval = (eye, grow, fill) => svgEl('ellipse', {
      cx: eye[0], cy: eye[1], rx: 12.5 + grow, ry: 16.1 + grow, fill: fill,
      transform: 'rotate(' + eye[2] + ' ' + eye[0] + ' ' + eye[1] + ')',
    });
    const ghost = el('span', 'gx-ghost', { 'aria-hidden': 'true' });
    const bob = el('span', 'gx-bob');
    const svg = svgEl('svg', { viewBox: '0 0 160 160', focusable: 'false' });
    const lids = svgEl('g', { class: 'gx-lids' });
    EYES.forEach((eye) => svg.appendChild(oval(eye, 1.2, '#000')));
    const whites = EYES.map((eye, i) => {
      const clip = svgEl('clipPath', { id: id + i });
      const socket = svgEl('g', { 'clip-path': 'url(#' + id + i + ')' });
      const white = oval(eye, 0, '#fff');
      const mover = svgEl('g', { class: 'gx-eye' });
      clip.appendChild(oval(eye, 0, '#000'));
      mover.appendChild(white);
      socket.appendChild(mover);
      svg.appendChild(clip);
      lids.appendChild(oval(eye, 0, '#f00'));
      lids.appendChild(socket);
      return mover;
    });
    svg.appendChild(lids);
    bob.appendChild(el('img', '', { src: LOGO, alt: '', width: '96', height: '96' }));
    bob.appendChild(svg);
    // Set by snow.js over the holidays.
    if (window.ghosxtHat) bob.appendChild(window.ghosxtHat());
    ghost.appendChild(bob);

    const look = (x, y) => whites.forEach((mover) => {
      mover.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    });
    look(4.8, -3.1);
    if (!calm) {
      scope.on(document, 'pointermove', (event) => {
        const box = ghost.getBoundingClientRect();
        const dx = event.clientX - (box.left + box.width * 0.36);
        const dy = event.clientY - (box.top + box.height * 0.65);
        const reach = 5.7 / Math.max(Math.hypot(dx, dy), 60);
        look(dx * reach, dy * reach);
      });
    }
    return ghost;
  }

  /* ------ EFFECTS: play something, then call next() to show the card ------ */

  // Runs one animation per node, all the same length, then moves on. The timer
  // is set first, so the page always comes back even if an animation fails.
  function play(scope, ms, tracks, next) {
    if (next) scope.after(ms, next);
    tracks.forEach((track) => track[0].animate(track[1], { duration: ms, fill: 'both', easing: 'linear' }));
  }

  const between = (low, high) => low + Math.random() * (high - low);

  const EFFECTS = {
    // The lights go out. Find the ghost with a flashlight.
    dark(scope, next, quit) {
      const stage = el('div', 'gx-stage', { 'role': 'dialog', 'aria-modal': 'true', 'aria-label': 'Lights out. Find the ghost.' });
      const beam = el('div', 'gx-dark');
      const ghost = button('gx-find', '', () => next(), { 'aria-label': 'The ghost' });
      const pill = el('div', 'gx-pill');
      const lights = button('gx-btn', 'Lights on', quit);
      const shine = (x, y) => {
        beam.style.setProperty('--x', x + 'px');
        beam.style.setProperty('--y', y + 'px');
      };
      // Hide at one side, high or low: clear of the logo in the menu bar, the
      // pill, and the middle of the screen where the light starts.
      const wide = window.innerWidth - 96;
      const high = window.innerHeight - 96;
      ghost.style.left = wide * (Math.random() < 0.5 ? between(0.03, 0.14) : between(0.86, 0.97)) + 'px';
      ghost.style.top = high * (Math.random() < 0.5 ? between(0.18, 0.28) : between(0.68, 0.78)) + 'px';
      ghost.appendChild(makeGhost(scope));
      pill.appendChild(el('span', '', {}, 'Find the ghost.'));
      pill.appendChild(lights);
      [ghost, beam, pill].forEach((node) => stage.appendChild(node));
      // The logo in the menu bar would be a decoy nobody can click.
      scope.add(el('style', '', {}, '.navbar-logo img{visibility:hidden}'), document.head);
      const follow = (event) => shine(event.clientX, event.clientY);
      stage.addEventListener('pointermove', follow);
      stage.addEventListener('pointerdown', follow);
      ghost.addEventListener('focus', () => {
        const box = ghost.getBoundingClientRect();
        shine(box.left + box.width / 2, box.top + box.height / 2);
      });
      stage.addEventListener('keydown', (event) => {
        if (event.key !== 'Tab') return;
        event.preventDefault();
        (document.activeElement === lights ? ghost : lights).focus();
      });
      scope.add(stage);
      lights.focus({ preventScroll: true });
    },

    // The window frosts over with the ghost behind it. Wipe it clear.
    frost(scope, next) {
      const stage = el('div', 'gx-stage', { 'role': 'dialog', 'aria-modal': 'true', 'aria-label': 'The window frosted over.' });
      const behind = el('div', 'gx-behind');
      const ice = el('canvas', 'gx-ice', { 'aria-hidden': 'true' });
      const pill = el('div', 'gx-pill');
      const defrost = button('gx-btn', 'Defrost', () => next());
      const wide = ice.width = window.innerWidth;
      const high = ice.height = window.innerHeight;
      const pen = ice.getContext('2d');
      const glass = pen.createRadialGradient(wide / 2, high / 2, 0, wide / 2, high / 2, Math.hypot(wide, high) / 2);
      glass.addColorStop(0, 'rgba(226,237,245,.9)');
      glass.addColorStop(1, 'rgba(190,213,230,.98)');
      pen.fillStyle = glass;
      pen.fillRect(0, 0, wide, high);
      // Frost ferns: six arms with twigs, thickest near the edges.
      pen.strokeStyle = '#fff';
      pen.lineCap = 'round';
      for (let i = 0; i < Math.min(wide * high / 5000, 260); i += 1) {
        const edge = Math.random() < 0.6;
        const side = Math.random() < 0.5;
        const near = edge ? Math.pow(Math.random(), 2) * 0.25 : Math.random();
        const flip = Math.random() < 0.5 ? near : 1 - near;
        const size = between(10, edge ? 58 : 30);
        pen.save();
        pen.translate(wide * (side ? flip : Math.random()), high * (side ? Math.random() : flip));
        pen.rotate(between(0, Math.PI));
        pen.globalAlpha = between(0.35, 0.9);
        pen.lineWidth = between(0.8, 2);
        pen.beginPath();
        for (let arm = 0; arm < 6; arm += 1) {
          pen.moveTo(0, 0);
          pen.lineTo(0, -size);
          [0.35, 0.55, 0.75].forEach((at) => {
            const twig = size * (1 - at) * 0.6;
            pen.moveTo(-twig, -size * at - twig);
            pen.lineTo(0, -size * at);
            pen.lineTo(twig, -size * at - twig);
          });
          pen.rotate(Math.PI / 3);
        }
        pen.stroke();
        pen.restore();
      }
      pen.globalCompositeOperation = 'destination-out';
      pen.lineWidth = 92;
      pen.lineJoin = 'round';
      // Count the 46px squares the hand has crossed. A third is enough.
      const wiped = new Set();
      const enough = Math.ceil(wide / 46) * Math.ceil(high / 46) / 3;
      let from = null;
      const wipe = (event) => {
        const to = [event.clientX, event.clientY];
        const start = from || to;
        pen.beginPath();
        pen.moveTo(start[0], start[1]);
        pen.lineTo(to[0] + 0.01, to[1]);
        pen.stroke();
        const steps = Math.ceil(Math.hypot(to[0] - start[0], to[1] - start[1]) / 23) || 1;
        for (let i = 0; i <= steps; i += 1) {
          const x = start[0] + (to[0] - start[0]) * i / steps;
          const y = start[1] + (to[1] - start[1]) * i / steps;
          [-23, 23].forEach((dx) => [-23, 23].forEach((dy) => {
            wiped.add(Math.floor((x + dx) / 46) + ',' + Math.floor((y + dy) / 46));
          }));
        }
        from = to;
      };
      ice.addEventListener('pointerdown', (event) => {
        ice.setPointerCapture(event.pointerId);
        from = null;
        wipe(event);
      });
      // A mouse wipes as it moves. A finger has to touch the glass anyway.
      ice.addEventListener('pointermove', (event) => {
        wipe(event);
        if (wiped.size >= enough) next();
      });
      ice.addEventListener('pointerleave', () => { from = null; });
      stage.addEventListener('keydown', (event) => {
        if (event.key === 'Tab') event.preventDefault();
      });
      behind.appendChild(makeGhost(scope));
      pill.appendChild(el('span', '', {}, 'Wipe the frost.'));
      pill.appendChild(defrost);
      [behind, ice, pill].forEach((node) => stage.appendChild(node));
      scope.add(stage);
      defrost.focus({ preventScroll: true });
    },

    // Old television: the picture collapses to a line, then comes back.
    reboot(scope, next) {
      const tv = el('div', 'gx-tv', { 'aria-hidden': 'true' });
      const top = tv.appendChild(el('i'));
      const bottom = tv.appendChild(el('i'));
      const line = tv.appendChild(el('b'));
      const text = tv.appendChild(el('p', '', {}, 'Have you tried turning it off and on again?'));
      const shutter = [
        { transform: 'scaleY(0)', easing: 'ease-in' },
        { transform: 'scaleY(1)', offset: 0.1 },
        { transform: 'scaleY(1)', offset: 0.88, easing: 'ease-out' },
        { transform: 'scaleY(0)' },
      ];
      scope.add(tv);
      play(scope, 2600, [
        [top, shutter],
        [bottom, shutter],
        [line, [
          { opacity: 0, transform: 'scaleX(1)' },
          { opacity: 1, transform: 'scaleX(1)', offset: 0.1, easing: 'ease-in' },
          { opacity: 1, transform: 'scaleX(.004)', offset: 0.19 },
          { opacity: 0, transform: 'scaleX(0)', offset: 0.22 },
          { opacity: 0, transform: 'scaleX(0)' },
        ]],
        [text, [
          { opacity: 0 },
          { opacity: 0, offset: 0.26 },
          { opacity: 1, offset: 0.32 },
          { opacity: 1, offset: 0.8 },
          { opacity: 0, offset: 0.86 },
          { opacity: 0 },
        ]],
      ], next);
    },

    // The heading on screen gets encrypted, then restored letter by letter.
    restore(scope, next) {
      const heading = Array.from(document.querySelectorAll('main h1,main h2,main h3')).find((node) => {
        const box = node.getBoundingClientRect();
        // 80px clears the menu bar at the top and the phone's Call bar at the bottom.
        return box.width && box.top > 80 && box.bottom < window.innerHeight - 80 && node.textContent.trim();
      });
      if (!heading) {
        next();
        return;
      }
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      const pieces = [];
      while (walker.nextNode()) pieces.push([walker.currentNode, walker.currentNode.data]);
      const total = pieces.reduce((n, piece) => n + piece[1].length, 0);
      const style = heading.getAttribute('style');
      // Hold the height so the text below stays put while the letters change.
      heading.style.height = getComputedStyle(heading).height;
      heading.style.overflow = 'hidden';
      scope.onEnd(() => {
        pieces.forEach((piece) => { piece[0].data = piece[1]; });
        // Set, then remove: removing alone leaves an empty style="" in Chrome.
        heading.setAttribute('style', style || '');
        if (style === null) heading.removeAttribute('style');
      });
      const noise = '#%&@$!?/<>[]{}=+*01';
      const started = performance.now();
      scope.every(45, () => {
        const healed = Math.max(0, (performance.now() - started - 900) / 1100) * total;
        let seen = 0;
        pieces.forEach((piece) => {
          piece[0].data = Array.from(piece[1]).map((c) => {
            seen += 1;
            return seen <= healed || /\s/.test(c) ? c : noise[Math.floor(Math.random() * noise.length)];
          }).join('');
        });
      });
      scope.after(2150, next);
    },

    // Every box on the page gets an outline for as long as the card is open.
    xray(scope, next, quit, wholeEgg) {
      wholeEgg.add(el('style', '', {}, XRAY), document.head);
      next();
    },

    // One pass from top to bottom.
    scan(scope, next) {
      const beam = scope.add(el('div', 'gx-beam', { 'aria-hidden': 'true' }));
      play(scope, 1500, [[beam, [
        { transform: 'translateY(-162px)' },
        { transform: 'translateY(100vh)' },
      ]]], next);
    },

    // The marine layer comes in and goes out again.
    fog(scope, next) {
      const fog = scope.add(el('div', 'gx-fog', { 'aria-hidden': 'true' }));
      const banks = [-25, 5, 30].map((top, i) => {
        const bank = fog.appendChild(el('i'));
        bank.style.top = 'calc(' + top + 'vh - 40vmax)';
        return [bank, [
          { transform: 'translateX(' + (-175 - i * 15) + 'vmax)' },
          { transform: 'translateX(' + (110 + i * 10) + 'vw)' },
        ]];
      });
      play(scope, 3200, banks);
      // Step out while the fog is still clearing.
      scope.after(2300, () => next(900));
    },

    // 404 page: the ghost keeps moving until it is caught three times.
    chase(scope, next, quit) {
      let left = 3;
      const status = el('span', '', { role: 'status' }, 'Catch me. Three times.');
      const pill = el('div', 'gx-pill');
      const move = () => {
        const x = between(12, window.innerWidth - 108);
        const y = between(90, Math.max(100, window.innerHeight - 260));
        ghost.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
      };
      const ghost = button('gx-find gx-run', '', () => {
        left -= 1;
        if (!left) {
          next();
          return;
        }
        status.textContent = left === 2 ? 'Two more.' : 'One more.';
        move();
      }, { 'aria-label': 'Catch the ghost' });
      ghost.appendChild(makeGhost(scope));
      pill.appendChild(status);
      pill.appendChild(button('gx-btn', 'Never mind', quit));
      move();
      scope.add(ghost);
      scope.add(pill);
      if (!calm) scope.every(1500, move);
      ghost.focus({ preventScroll: true });
    },
  };

  /* ------ GATES: a question the card asks before it opens up ------ */

  const GATES = {
    quiz(card, open, seed) {
      const wrong = (why) => () => card.say('Look again.', why);
      const choices = [
        ['ghosxt.com', open],
        ['ghosxt.corn', wrong('That one ends in r and n, not m.')],
        ['gh0sxt.com', wrong('That one has a zero where the o should be.')],
      ];
      const turn = seed % 3;
      card.say('Which one is really us?', 'Two of these are fakes.', choices.slice(turn).concat(choices.slice(0, turn)));
    },
    verify(card, open) {
      card.say('Access denied.', "I don't know you yet.", [["Verify it's you", () => {
        card.say('Verified.', 'That was a second ago, though. Verify again.', [['Verify again', open]]);
      }]]);
    },
  };

  /* ------ SECRET WORDS: each gets the card, and a way to the ghost's usual lines ------ */

  // A practice email, one tappable line at a time: [text, what the ghost says,
  // is it a giveaway]. The addresses end in .example, which nobody can own.
  const MAIL = [
    ['From: IT Help Desk <helpdesk@yourcompany-login.example>', "Yes. That isn't your company's address. It's a new one made to look like it.", true],
    ['Subject: Mailbox notice', "Nothing wrong there. Good fakes keep the boring parts boring."],
    ['Hi Sam,', "They got the name right. Names are easy to find, so that proves nothing either way."],
    ['Your mailbox closes in 30 minutes unless you confirm your password.', "Yes. The clock is there so you don't stop and ask anybody.", true],
    ['Keep my mailbox: yourcompany.files-4821.example', "Yes. The end of the address is what counts, and this one ends in files-4821.example.", true],
    ['Thank you, IT Help Desk', "Polite, but so are most people who want your password."],
  ];

  const WORDS = {
    // Not a word anyone types: the Christmas Day gift on the home page asks for it.
    gift(card, open) {
      card.say('Merry Christmas.', "I wrapped you a tested backup. Some assembly required: restore one real file and make sure it opens.", [['What else?', open]], true);
    },
    phish(card, open) {
      const mail = el('div', 'gx-mail', { role: 'group', 'aria-label': 'Practice email' });
      let left = 3;
      MAIL.forEach((row) => {
        const part = button('', row[0], () => {
          if (row[2] && !part.classList.contains('gx-hit')) {
            part.classList.add('gx-hit');
            part.appendChild(el('b', '', {}, 'Giveaway'));
            left -= 1;
          }
          if (left) {
            card.say(left === 3 ? 'Three to find.' : left === 2 ? 'Two to go.' : 'One to go.', row[1]);
          } else {
            card.say('You caught all three.', "When a real one shows up: don't click, don't reply, and tell whoever runs your IT.", [['What else?', open]], true);
          }
        });
        mail.appendChild(part);
      });
      card.say('Spot the phish.', 'This email is a fake. Tap the three giveaways.', [['Skip it', open]]);
      card.show(mail);
    },
    password(card, open) {
      const answer = (title, line) => () => card.say(title, line, [['What else?', open]], true);
      card.say("Please tell me that isn't yours.", "It's one of the first guesses anyone tries. I didn't write it down.", [
        ["It's mine", answer('Thank you for being honest.', "Change it today, turn on MFA, and we'll never speak of this again.")],
        ["It isn't", answer('Good.', "Now ask the person at the next desk. Gently.")],
      ]);
    },
    restore(card, open, title) {
      card.say(title || 'Boo.', "Restoring is easy when there's a good copy. When did you last test yours?", [['What else?', open]], true);
    },
  };

  /* ------ THE CARD ------ */

  function makeCard(scope) {
    const card = el('div', 'gx-card', { 'role': 'dialog', 'aria-labelledby': 'gx-title', 'aria-describedby': 'gx-line', 'tabindex': '-1' });
    const words = el('div', '', { 'aria-live': 'polite' });
    const title = words.appendChild(el('p', 'gx-title', { id: 'gx-title' }));
    const line = words.appendChild(el('p', 'gx-line', { id: 'gx-line' }));
    const row = el('div', 'gx-row');
    const call = el('a', 'gx-call', { href: 'tel:+18312040501' }, '(831) 204-0501');
    card.appendChild(makeGhost(scope));
    card.appendChild(words);
    card.appendChild(row);
    card.appendChild(button('gx-close', '\u00d7', scope.end, { 'aria-label': 'Close' }));
    scope.add(card);
    // An effect can run for two seconds first. If the visitor has started
    // typing in a form by then, leave the cursor where it is.
    if (!document.activeElement.matches('input,textarea,select,[contenteditable]')) card.focus({ preventScroll: true });
    let extra = null;
    return {
      // Something bigger than a line, between the words and the buttons.
      show(node) {
        if (extra) extra.remove();
        extra = node;
        if (node) card.insertBefore(node, row);
      },
      // Leave the buttons out to keep the ones already there.
      say(newTitle, newLine, buttons, withPhone) {
        title.textContent = newTitle;
        line.textContent = typeof newLine === 'function' ? newLine() : newLine;
        if (!buttons) return;
        const hadFocus = row.contains(document.activeElement);
        row.textContent = '';
        buttons.forEach((pair) => row.appendChild(button('gx-btn', pair[0], pair[1])));
        if (withPhone) row.appendChild(call);
        if (hadFocus) row.firstChild.focus({ preventScroll: true });
      },
    };
  }

  // Konami code: thirty extra lives, some of them visible.
  function swarm(scope) {
    const sky = scope.add(el('div', 'gx-swarm', { 'aria-hidden': 'true' }));
    for (let i = 0; i < 18; i += 1) {
      const size = Math.round(between(40, 90));
      const ghost = sky.appendChild(el('img', '', { src: LOGO, alt: '', width: size, height: size }));
      ghost.style.left = between(0, 94) + '%';
      const turn = between(-20, 20);
      ghost.animate([
        { transform: 'none', opacity: 1 },
        { opacity: 1, offset: 0.7 },
        { transform: 'translateY(-115vh) rotate(' + turn + 'deg)', opacity: 0 },
      ], { duration: between(2200, 4200), delay: between(0, 900), fill: 'both', easing: 'ease-out' });
    }
    scope.after(5300, () => sky.remove());
  }

  /* ------ START ------ */

  let live = null;
  let another = null;
  let answerWord = null;

  window.ghosxtEgg = function (how) {
    // Calling the ghost again while the card is open asks for another line, and
    // a secret word changes the subject.
    if (live) {
      if (WORDS[how] && answerWord) answerWord(how);
      else if (another) another();
      return;
    }
    const egg = eggForPage();
    const konami = how === 'konami';
    const word = !egg.quiet && WORDS[how] ? how : '';
    const effect = konami ? undefined : word ? (word === 'restore' ? word : undefined) : egg.effect;
    const cameFrom = document.activeElement;
    const scope = makeScope();
    const stage = makeScope();
    let shown = 0;
    let greeted = false;

    live = scope;
    scope.onEnd(() => {
      live = null;
      another = null;
      answerWord = null;
      // Hand focus back only if closing the ghost left it nowhere.
      const lost = !document.activeElement || document.activeElement === document.body;
      if (lost && cameFrom && cameFrom !== document.body && cameFrom.isConnected) cameFrom.focus({ preventScroll: true });
    });
    scope.add(el('style', '', {}, CSS), document.head);
    scope.on(document, 'keydown', (event) => {
      if (event.key === 'Escape') scope.end();
    });
    scope.onEnd(stage.end);

    const moves = EFFECTS[effect] && effect !== 'xray' && effect !== 'chase';
    const played = effect && !(calm && moves);
    if (konami) {
      egg.lines.unshift("Your server still only has the one. Is it backed up?");
      if (!calm) swarm(scope);
    }

    const showCard = (linger) => {
      if (linger) stage.after(linger, stage.end);
      else stage.end();
      const card = makeCard(scope);
      const heading = played && TITLES[effect];
      const open = () => {
        const next = () => {
          shown = (shown + 1) % egg.lines.length;
          card.say('Still here.', egg.lines[shown]);
        };
        const buttons = [['Another one', next]];
        if (answerWord) buttons.push(['Spot the phish', () => answerWord('phish')]);
        another = next;
        card.show(null);
        card.say(greeted ? 'Still here.' : konami ? '30 extra lives.' : heading || 'Boo.', egg.lines[0], buttons, true);
        greeted = true;
      };
      if (!egg.quiet) {
        answerWord = (name, title) => {
          another = null;
          greeted = true;
          card.show(null);
          WORDS[name](card, open, title);
        };
      }
      if (word) answerWord(word, heading);
      else if (GATES[effect]) GATES[effect](card, open, egg.seed);
      else open();
    };

    if (played && EFFECTS[effect]) EFFECTS[effect](stage, showCard, scope.end, scope);
    else showCard();
  };
})();
