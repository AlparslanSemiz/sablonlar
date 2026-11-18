# Tek kapi: CI ve ajan ayni komutu calistirir. Kapi kirilirsa kod duzeltilir, esik gevsetilmez.
RUN := uv run
.PHONY: kurulum kontrol bicimle mutasyon denetim gizli

kurulum:
	uv sync --locked
	$(RUN) pre-commit install

kontrol:
	$(RUN) ruff format --check
	$(RUN) ruff check
	$(RUN) pyright
	$(RUN) lint-imports
	$(RUN) vulture
	$(RUN) pytest
	$(RUN) coverage report --include="src/app/features/*/core.py" --fail-under=80

bicimle:
	$(RUN) ruff format
	$(RUN) ruff check --fix

mutasyon:
	uv run --group mutation mutmut run

denetim:
	$(RUN) pip-audit

gizli:
	gitleaks git --redact -v
