# ItFtI plugins

This repository holds Claude Code plugins for ItFtI. The entry plugins give you a way to start one [Impact to Funding](https://github.com/zhiganov/impact-to-funding) (ItF) task by name. ItF holds the playbooks and applies its privacy guidance when you use them.

## Impact to Funding

`plugins/itf/` holds the core skill and its local reference library. ItF's release workflow generates this folder from a tagged release. Make changes in the [source repository](https://github.com/zhiganov/impact-to-funding), then release them through that workflow. The folder includes its licences.

## Ask for support

Use this plugin to draft or revise a request for funding, sponsorship, time or resources.

```sh
claude plugin marketplace add zhiganov/impact-to-funding
claude plugin install itf-ask-for-support@impact-to-funding
```

Installing `itf-ask-for-support` also installs the core `itf` plugin. It needs `itf` to run the playbook.

## GitHub sponsorship

Use this plugin to draft a GitHub Sponsors profile, tiers, funding links or an update, or to prepare a `FUNDING.yml` file.

```sh
claude plugin marketplace add zhiganov/impact-to-funding
claude plugin install itf-github-sponsorship@impact-to-funding
```

## Contribute to an organisation

Use this plugin to explore a need an organisation has shared and shape a contribution that fits your skills.

```sh
claude plugin marketplace add zhiganov/impact-to-funding
claude plugin install itf-organisation-contributions@impact-to-funding
```

## Reconstruct a theory of change

Use this plugin to work out how an existing project creates change or compare what it says with what it does.

```sh
claude plugin marketplace add zhiganov/impact-to-funding
claude plugin install itf-reconstruct-theory-of-change@impact-to-funding
```

## Limits

The entry plugins are for Claude Code only for now.

## Licences

[Software and tests use MIT; written content uses CC BY-SA 4.0.](LICENSE)
