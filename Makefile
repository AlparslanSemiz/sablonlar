.PHONY: kontrol
kontrol:
	cd yigin/hono-workers && npm ci --silent && npm run kontrol
	cd yigin/vite-react && npm ci --silent && npm run kontrol
	cd yigin/python-cli && uv sync -q && $(MAKE) kontrol
