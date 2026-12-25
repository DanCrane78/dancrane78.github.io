# stitch song. source

dan's phone prototypes, one folder each, built to static files at the site root.
the prototype code came in whole. what changed on the way in is small and always the same: saving is on the device instead of a server, song packs go through `/stitch/spine.js`, and the prototype's own merge-pack export is gone.
`shell/` stands in for the hosted shell the prototypes ran in.

    npm ci
    npm run build            # all
    npm run build -- draft   # one
