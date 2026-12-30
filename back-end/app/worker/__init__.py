"""The AI worker: a separate process that runs queued AI tasks.

Start it with `python -m app.worker`. It shares the API's database and
settings, but loads the AI models, so the API process stays light.
"""
