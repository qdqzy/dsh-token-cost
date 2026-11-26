window.__ModuleLoader__.load({
	id: "dsh-token-cost",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		var react = require("react");
		var jsxRuntime = require("react/jsx-runtime");
		var reactDom = require("react-dom");

		var styleInjected = false;
		var STYLE = [
			".dtc-cost-anchor{min-width:0;display:inline-flex}",
			".dtc-cost-pill{min-width:0;height:calc(28px + var(--dsh-content-font-delta,0px));border-radius:var(--dsw-radius-sm);color:var(--dsw-alias-label-tertiary);font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);font-variant-numeric:tabular-nums;line-height:calc(24px + var(--dsh-content-font-delta,0px));white-space:nowrap;cursor:pointer;background:0 0;border:none;align-items:center;gap:4px;padding:6px 8px;display:inline-flex}",
			".dtc-cost-pill:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-tertiary)}",
			".dtc-cost-pill[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-tertiary)}",
			".dtc-cost-label{text-overflow:ellipsis;min-width:0;overflow:hidden}",
			".dtc-cost-backdrop{position:fixed;inset:0;z-index:1099;background:transparent}",
			".dtc-cost-dialog{z-index:1100;box-sizing:border-box;width:max-content;min-width:min(320px,calc(100vw - 24px));max-width:min(460px,calc(100vw - 24px));border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-secondary);border:1px solid var(--dsw-alias-border-l1);padding:16px;font-size:12px;line-height:18px;position:fixed;right:16px;bottom:96px;overflow:hidden auto;max-height:calc(100vh - 120px)}",
			".dtc-cost-title{color:var(--dsw-alias-label-primary);justify-content:space-between;gap:16px;margin-bottom:8px;font-weight:500;display:flex}",
			".dtc-cost-titlevalue{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary)}",
			".dtc-cost-rule{border-top:.5px solid var(--dsw-alias-border-l2);margin-bottom:10px}",
			".dtc-cost-table{display:grid;grid-template-columns:minmax(90px,auto) auto;gap:6px 16px;margin:0}",
			".dtc-cost-model{overflow-wrap:anywhere;color:var(--dsw-alias-label-primary)}",
			".dtc-cost-amount{font-variant-numeric:tabular-nums;text-align:right;color:var(--dsw-alias-label-primary)}",
			".dtc-cost-sub{color:var(--dsw-alias-label-tertiary);font-variant-numeric:tabular-nums;text-align:right}",
			".dtc-cost-unpriced{color:var(--dsw-alias-state-warn-primary);font-variant-numeric:tabular-nums;text-align:right}",
			".dtc-cost-note{color:var(--dsw-alias-label-tertiary);margin-top:8px;line-height:16px}"
		].join("");

		function ensureStyle() {
			if (styleInjected) return;
			styleInjected = true;
			if (typeof document === "undefined") return;
			if (document.querySelector("style[data-plugin-css='dsh-token-cost']")) return;
			var tag = document.createElement("style");
			tag.dataset.plugin = "dsh-token-cost";
			tag.dataset.pluginCss = "dsh-token-cost";
			tag.textContent = STYLE;
			document.head.appendChild(tag);
		}

		function currencySymbol(currency) {
			return currency === "CNY" || currency === "RMB" ? "\u00a5" : "$";
		}

		function formatMoney(amount, currency) {
			var sym = currencySymbol(currency);
			if (!(typeof amount === "number") || !isFinite(amount) || amount <= 0) {
				return sym + "0";
			}
			if (amount >= 1) return sym + amount.toFixed(2);
			if (amount >= 0.01) return sym + amount.toFixed(4);
			return sym + amount.toFixed(6);
		}

		function formatTokens(value) {
			if (!(typeof value === "number") || !isFinite(value) || value <= 0) return "0";
			if (value >= 100000) return (value / 1000).toFixed(0) + "k";
			if (value >= 1000) return (value / 1000).toFixed(1) + "k";
			return String(Math.round(value));
		}

		function CostPill(props) {
			var useProjection = props.useProjection;
			ensureStyle();
			var data = useProjection("tokenCost");
			var openState = react.useState(false);
			var open = openState[0];
			var setOpen = openState[1];

			if (data === undefined || data === null) return null;
			var total = data.totalCost || 0;
			var models = data.byModel || [];
			var currency = data.currency || "USD";
			if (total <= 0 && models.length === 0) return null;

			var totalText = formatMoney(total, currency);

			var rows = [];
			var i;
			for (i = 0; i < models.length; i++) {
				var entry = models[i];
				if (entry.priced === false) {
					rows.push(
						jsxRuntime.jsx("span", {
							className: "dtc-cost-model",
							children: entry.provider + "/" + entry.model
						}),
						jsxRuntime.jsx("span", {
							className: "dtc-cost-unpriced",
							children: "\u672a\u5b9a\u4ef7 / unpriced"
						})
					);
					continue;
				}
				rows.push(
					jsxRuntime.jsx("span", {
						className: "dtc-cost-model",
						children: entry.provider + "/" + entry.model
					}),
					jsxRuntime.jsx("span", {
						className: "dtc-cost-amount",
						children: formatMoney(entry.cost, currency)
					}),
					jsxRuntime.jsx("span", {
						className: "dtc-cost-sub",
						children:
							"\u8f93\u5165 " +
							formatTokens(entry.inputTokens + (entry.cacheWriteTokens || 0)) +
							" tok"
					}),
					jsxRuntime.jsx("span", {
						className: "dtc-cost-sub",
						children: "\u8f93\u51fa " + formatTokens(entry.outputTokens) + " tok"
					})
				);
			}

			rows.push(
				jsxRuntime.jsx("span", {
					className: "dtc-cost-model",
					children: "\u603b\u8ba1 / Total"
				}),
				jsxRuntime.jsx("span", {
					className: "dtc-cost-amount",
					children: "\u2248 " + totalText
				})
			);

			var dialog = null;
			if (open) {
				dialog = reactDom.createPortal(
					jsxRuntime.jsxs(react.Fragment, {
						children: [
							jsxRuntime.jsx("div", {
								className: "dtc-cost-backdrop",
								onClick: function () {
									setOpen(false);
								}
							}),
							jsxRuntime.jsx("div", {
								className: "dtc-cost-dialog",
								role: "dialog",
								"aria-label": "\u63a8\u7406\u8d39\u7528\u4f30\u7b97",
								children: [
									jsxRuntime.jsxs("div", {
										className: "dtc-cost-title",
										children: [
											jsxRuntime.jsx("span", {
												children: "\u63a8\u7406\u8d39\u7528\u4f30\u7b97 / Cost"
											}),
											jsxRuntime.jsx("span", {
												className: "dtc-cost-titlevalue",
												children: "\u2248 " + totalText
											})
										]
									}),
									jsxRuntime.jsx("div", {
										className: "dtc-cost-rule",
										"aria-hidden": true
									}),
									jsxRuntime.jsx("div", {
										className: "dtc-cost-table",
										"data-token-cost-details": true,
										children: rows
									}),
									data.totalPriced === false
										? jsxRuntime.jsx("div", {
												className: "dtc-cost-note",
												children:
													"\u6ce8\uff1a\u90e8\u5206\u6a21\u578b\u672a\u914d\u4ef7\uff0c\u603b\u989d\u4ec5\u7edf\u8ba1\u5df2\u914d\u4ef7\u90e8\u5206\u3002"
											})
										: null
								]
							})
						]
					}),
					document.body
				);
			}

			return jsxRuntime.jsxs("span", {
				className: "dtc-cost-anchor",
				"data-composer-stat": "cost",
				children: [
					jsxRuntime.jsx("button", {
						type: "button",
						className: "dtc-cost-pill",
						"aria-haspopup": "dialog",
						"aria-expanded": open,
						"aria-label": "\u63a8\u7406\u8d39\u7528\u4f30\u7b97",
						title: "\u63a8\u7406\u8d39\u7528\u4f30\u7b97 / Cost",
						onClick: function () {
							setOpen(!open);
						},
						children: jsxRuntime.jsx("span", {
							className: "dtc-cost-label",
							children: "\u2248 " + totalText
						})
					}),
					dialog
				]
			});
		}

		var inject = ["slots"];

		function apply(ctx) {
			ctx.slots.inject("conversation.composer.dock", () =>
				ctx.slots.register(
					{
						name: "conversation.composer.dock",
						id: "cost",
						order: 2
					},
					CostPill
				)
			);
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map
