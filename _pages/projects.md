---
layout: page
permalink: /projects/
title: projects
description: Open projects from my team at NVIDIA and personal open-source tools
nav: true
nav_order: 8
---

## team projects at NVIDIA

{% for project in site.data.team_projects %}{% if project.visible != false %}
**[{{ project.title }}]({{ project.url }})**, {{ project.year }}
<br>{{ project.description }}
<br><a href="{{ project.url }}" class="btn-presentation btn-code">{{ project.link_label }}</a>

{% endif %}{% endfor %}

## personal projects

{% for project in site.data.projects %}{% if project.visible != false %}
**[{{ project.title }}]({{ project.url }})**, {{ project.year }}
<br>{{ project.description }}
<br><a href="{{ project.url }}" class="btn-presentation btn-code">CODE</a>

{% endif %}{% endfor %}
