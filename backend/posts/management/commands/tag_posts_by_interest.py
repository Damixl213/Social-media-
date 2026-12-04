from django.core.management.base import BaseCommand

from posts.interest_tags import (
    HASHTAG_TO_INTEREST,
    extract_hashtags,
    get_interest_names_for_hashtags,
)
from posts.models import Post
from users.models import Interest


class Command(BaseCommand):
    help = "Assign registered interests to existing posts based on their hashtags."

    def handle(self, *args, **options):
        interest_ids = dict(
            Interest.objects.filter(name__in=set(HASHTAG_TO_INTEREST.values()))
            .values_list("name", "id")
        )
        through_model = Post.interests.through
        pending_links = []
        matched_posts = 0

        for post in Post.objects.only("id", "caption").iterator(chunk_size=500):
            names = get_interest_names_for_hashtags(extract_hashtags(post.caption))
            matching_ids = {interest_ids[name] for name in names if name in interest_ids}
            if not matching_ids:
                continue

            matched_posts += 1
            pending_links.extend(
                through_model(post_id=post.id, interest_id=interest_id)
                for interest_id in matching_ids
            )
            if len(pending_links) >= 1000:
                through_model.objects.bulk_create(pending_links, ignore_conflicts=True)
                pending_links.clear()

        if pending_links:
            through_model.objects.bulk_create(pending_links, ignore_conflicts=True)

        self.stdout.write(
            self.style.SUCCESS(
                f"Processed mapped hashtags on {matched_posts} existing posts."
            )
        )

