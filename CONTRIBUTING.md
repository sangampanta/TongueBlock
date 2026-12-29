# Contributing to TongueBlock

TongueBlock is free for everyone, and nobody makes money from it. You can help by fixing a sentence,
improving an explanation, adding a language or improving the app.

## How a change gets in

1. Fork the repository and create a branch.
2. Make one focused change. For a new language or a large feature, open an issue first.
3. Run the checks below and open a pull request against `main`.
4. Sangam Panta reviews it. Only the owner merges, and only `main` is deployed to
   [tongueblock.pages.dev](https://tongueblock.pages.dev).

## Where things are

- Lessons: `Languages/<Target>/spine/` holds answers and pronunciation; `Languages/<Target>/overlays/<source>/`
  holds the learner-language prompts and explanations. The table format is in [AGENTS.md §4](AGENTS.md).
- App: `Webpage/src/`.
- Teaching and quality rules: [AGENTS.md](AGENTS.md). Adding a language: [AGENTS.md §5](AGENTS.md).
- Architecture: [.agent/README.md](.agent/README.md).

Some documents mention `00-Development/`, `log.md` and `SECURITY-REVIEW.md`. Those are the owner's private
working files and are not in the repository. You do not need them; describe your change in the pull request.

## Build and check

You need Python 3. There is nothing to install.

```bash
python3 Webpage/build.py --no-bump
python3 Webpage/verify_prompts.py
python3 Webpage/verify_insights.py
python3 Webpage/verify_language_refs.py
python3 Webpage/verify_i18n.py
```

Open `Webpage/TongueBlock.html` in a browser to try the result.

**Do not commit the generated files** (`Webpage/index.html`, `Webpage/TongueBlock.html`,
`Webpage/standalone/`) or bump the version. The owner does both at release. To discard them:

```bash
git restore Webpage/index.html Webpage/TongueBlock.html Webpage/standalone
```

## Language content

- Write your own sentences. Do not copy from textbooks, courses, songs or published retellings.
- Check forms against the references in that language's `Sources.md`, and say in the pull request whether a
  fluent speaker has reviewed it.

## Voices and your own deployment

The app works without a key, using device voices. For Microsoft neural voices in your own deployment, set your
own Azure `TTS_KEY` and `TTS_REGION` as private environment variables, and replace the KV namespace `id` in
`wrangler.toml` with your own. Never commit a key. The Microsoft voices are not covered by this repository's licence.

## Licence of contributions

By contributing, you agree to license your work under [CC BY-NC-SA 4.0](LICENSE), the same licence as the rest
of the project, and confirm you have the right to do so. You keep your copyright. The NonCommercial term applies
to everyone's use of your contribution, including the owner's.
