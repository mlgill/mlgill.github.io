# ARM64 manifests. Bootstrap HTTPS for the signed Ubuntu snapshot with Node's roots.
FROM node:24.18.0-bookworm-slim@sha256:af01d58b748ec92b1d6e8e11429aad424fd1e68c848185399dca0596a1ab8f5c AS node
RUN node -p 'require("node:tls").rootCertificates.join("\n")' > /roots.pem

FROM ubuntu:24.04@sha256:0441d7a15b4d567b3e581c598cea45bd2f38cb2834c3b706550c8bebf075064f
RUN --mount=type=bind,from=node,source=/roots.pem,target=/roots.pem \
    sed -i 's|^URIs: .*|URIs: https://snapshot.ubuntu.com/ubuntu/20261212T000000Z/|' /etc/apt/sources.list.d/ubuntu.sources \
    && apt-get -o Acquire::https::CaInfo=/roots.pem update \
    && DEBIAN_FRONTEND=noninteractive apt-get -o Acquire::https::CaInfo=/roots.pem install -y --no-install-recommends \
       ca-certificates poppler-utils unzip fonts-dejavu-core fonts-liberation fonts-noto-color-emoji \
       libasound2t64 libatk-bridge2.0-0t64 libcups2t64 libgbm1 libgtk-3-0t64 libnss3 libxss1 \
       libx11-xcb1 libxshmfence1 libxrandr2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 \
    && rm -rf /var/lib/apt/lists/*

COPY --from=node /usr/local/ /usr/local/
WORKDIR /work
COPY .node-version .puppeteerrc.cjs ./
COPY scripts/package.json scripts/package-lock.json scripts/
RUN test "$(node -v)" = "v$(cat .node-version)" && test "$(node -p process.arch)" = arm64 \
    && npm --prefix scripts ci --include=dev --no-audit --no-fund \
    && chmod -R a+rX .cache/puppeteer && rm -rf /root/.npm \
    && mkdir -m 1777 scripts/tests \
    && .cache/puppeteer/chrome/linux_arm-*/chrome-linux-arm64/chrome --version

COPY docker/validate.sh /usr/local/bin/validate.sh
ENTRYPOINT ["bash", "/usr/local/bin/validate.sh"]
