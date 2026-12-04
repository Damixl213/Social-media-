from django.db import migrations


def update_age_thresholds(apps, schema_editor):
    Post = apps.get_model("posts", "Post")
    pending_updates = []

    for post in Post.objects.filter(min_age__gt=0).only(
        "id", "min_age", "moderation"
    ).iterator():
        moderation = post.moderation
        checks = moderation.get("media_checks", []) if isinstance(moderation, dict) else []
        has_nudity = any(
            isinstance(check, dict)
            and isinstance(check.get("rules"), list)
            and any(
                isinstance(rule, str) and rule.startswith("nudity_age_gate:")
                for rule in check["rules"]
            )
            for check in checks
        ) if isinstance(checks, list) else False

        post.min_age = 20 if has_nudity else 18
        post.warning = (
            "This content is restricted to viewers aged 20 and older."
            if has_nudity
            else "This content is restricted to viewers aged 18 and older."
        )
        pending_updates.append(post)
        if len(pending_updates) >= 500:
            Post.objects.bulk_update(pending_updates, ["min_age", "warning"])
            pending_updates.clear()

    if pending_updates:
        Post.objects.bulk_update(pending_updates, ["min_age", "warning"])


class Migration(migrations.Migration):

    dependencies = [
        ("posts", "0009_post_restricted_image_preview_and_more"),
    ]

    operations = [
        migrations.RunPython(update_age_thresholds, migrations.RunPython.noop),
    ]
