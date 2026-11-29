# Dialoid

Easy peasy vn maker build on js  
Development can be slow

## Philosophy

> Everything should be made as simple as possible, but not simpler  
> ~ Albert Einstein

- Easy: add and write whatever up in your mind straight into the dead easy scripting language, no more crawling the entire config files
- Flexible: everything is not hard coded, change how it's looks in html and css whatever you want
- Solid: no going-to-obsolete or overwhelming frameworks or dependencies, everything is coded the simplest way and made for long term maintenance
- Modular: you can write your own plugins with custom script and components with integration to the script

## Why

I find the language of other visual novels where way too rigid and repetitive by adding speaker for every single dialogue, and the must to getting started with configuration files that can be very overwhelming. Dialoid takes a focus in one directory and a script just to get started, with language that designed to be simplistic, comfortable and flexible as much as possible.

## Spec

```
---
{item}: {value}
---
Example:
---
name: Dialoid example
desc: Little guide on how to use Dialoid
init: init.dloid
---

# {comment}

=== {id} ===
Example:
=== intro ===

{speaker} => {message}
Example:
Risa => Hello

{speaker} => ::
  {message}
  {message}
::
Example:
Risa =>
  Hello
  I'm Risa

@{plugin}({args})
Example:
@canvas(risa.json#sleep)

@import({path})
Example:
@import(algebra.dloid)
```

## Features

Basic

- [x] parse a `.dloid` file  
  source: `dialoid/parser.js`
  - [x] import `.dloid` on `.dloid` files
- [x] render the parsed data into DOM  
  source: `dialoid/render.js`
- [x] game configuration  
  source: `dialoid/dialoid.js`  
  config: `scripts/config.dloid`
  - [x] name, description
  - [x] main init `.dloid` file
- [x] auto mode for dialogues
- [x] save dialogue state

Advanced

- [ ] GUI server in local  
  source: `dialoid/gui/`
  - [ ] see live-changes of the game
  - [ ] manage plugins, includes use the canvas plugin
- [ ] built-in canvas plugin (WYSIWYG)  
  source: `dialoid/canvas/`. projects files on `assets/canvas/{project.json}`, images are on `assets/canvas/img`
  - [ ] create, save and load a project
  - [ ] add images, text, positioning and scaling them
  - [ ] create multiple keyframes in one project (like add little modifications in one project)
- [ ] build into fully compiled app (without DOM)  
  source: `dialoid/build.js`. dist: `dist`
